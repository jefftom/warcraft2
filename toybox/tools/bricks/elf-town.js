// The elves' town in bricks: trees that have been talked into being houses. Same
// rules as architecture.js; what stands at the water, grows ships or trains
// singers is in elf-harbour.js, the moulded leaves and branches in elf-town-kit.js.

import { hash } from '../../../src/three/geo.js';
import { BRICK, BRICK_COLORS as C, PITCH, PLATE, cyl, merge, rbox, sphere, stud, torus } from './kit.js';
import { Site } from './site.js';
import { ELF, arch, around, bark, bell, blossom, burr, crown, lamps, lantern, leaf, leafBanner, lights, limb, pennon, porthole, railing, roots, stoneRing, veins } from './elf-town-kit.js';

const { cos, sin, PI } = Math;
const TURN = PI * 2;
const WHITE_HOT = '#dff4ff';
const BLUE_HOT = '#58b4f2';

// ---- the Hollow Oak, and the Crown Oak ----------------------------------------------

function townhall(tc, keep = false) {
  const s = new Site(4);
  const glow = [];
  const lamp = lamps(s, glow);
  s.plates(0, 0, 20, 20, (x, z) => (z === 15 && (x === 5 || x === 10) ? C.tan : C.green), 0, 5, (x, z) => (x === 0 || x === 15) && (z === 0 || z === 15));
  const y = PLATE;
  const cz = -0.25;
  s.add(cyl(1.66, 1.7, 0.1, 32, ELF.stoneDark, { y: y + 0.05, z: cz }));
  stoneRing(s, 0, cz, 1.6, y, 24, 0.4, 0.2);
  // The trunk: fluted courses, wide at the foot and again where it branches.
  const COURSES = keep ? 11 : 8;
  const foot = y + 0.1;
  const wide = (h) => 1 + 0.3 * Math.exp(-h * 3) + 0.09 * Math.max(0, h - 1.2) * (keep ? -1 : 1);
  for (let c = 0; c < COURSES; c++) s.add(bark(wide((c + 1) * BRICK), wide(c * BRICK), BRICK - 0.008, c % 3 === 1 ? ELF.woodLight : ELF.wood, {}, { y: foot + c * BRICK, z: cz }));
  const top = foot + COURSES * BRICK;
  roots(s, 0, cz, 1.2, y, [[0.62, 1.95], [-0.62, 1.95], [1.3, 1.85], [-1.35, 1.9], [2.2, 1.95], [-2.25, 1.95], [3.1, 1.7]], 0.15);
  // A round double door in a stone frame, with a lamp to each side.
  const front = cz + wide(0.4);
  s.add(arch(0.98, 1.0, 0.3, ELF.cream, { y, z: front - 0.2 }), arch(0.8, 0.9, 0.34, ELF.woodDark, { y, z: front - 0.2 }));
  for (const k of [-1, 1]) s.add(rbox(0.34, 0.5, 0.05, ELF.woodLight, { x: k * 0.185, y: y + 0.27, z: front + 0.15 }, 0.012), cyl(0.18, 0.18, 0.05, 12, ELF.woodLight, { x: k * 0.185, y: y + 0.6, z: front + 0.15, rx: PI / 2 }), sphere(0.03, ELF.silver, { x: k * 0.06, y: y + 0.42, z: front + 0.19 }, 8, 6));
  for (const a of [-0.52, 0.52]) lamp(lantern(0, y + 0.95, wide(0.8) + 0.16, 1.3, 0.05), a, 0, cz);
  // Lit windows all the way up.
  for (const [a, h, r] of [[-0.72, 1.35, 0.17], ...(keep ? [] : [[0, 1.62, 0.2]]), [1.75, 1.25, 0.18], [-1.7, 0.95, 0.18], [-1.25, 1.6, 0.14], [PI, 1.1, 0.2]]) lamp(porthole(0, y + h, wide(h) + 0.02, r), a, 0, cz);
  // A stair winds round the trunk, up to a landing over the door.
  const STEPS = 25;
  for (let i = 0; i < STEPS; i++) {
    const k = i / (STEPS - 1);
    const h = 0.16 + k * 1.12;
    const rail = i % 3 ? [] : [cyl(0.018, 0.018, 0.26, 6, ELF.woodDark, { y: y + h + 0.14, z: wide(h) + 0.32 }), sphere(0.03, ELF.silver, { y: y + h + 0.28, z: wide(h) + 0.32 }, 7, 5)];
    s.add(around(0.75 + k * (TURN - 1.25), 0, cz, rbox(0.24, 0.05, 0.42, i % 2 ? ELF.woodLight : ELF.cream, { y: y + h, z: wide(h) + 0.14 }, 0.012), ...rail));
  }
  // Flower beds by the path.
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) s.add(sphere(0.13, i % 2 ? ELF.moss : ELF.leaf, { x: k * (0.75 + i * 0.27), y: y + 0.04, z: 1.72 - i * 0.09, sy: 0.8 }, 10, 6), blossom(k * (0.75 + i * 0.27), y + 0.15, 1.74 - i * 0.09, 0.075, [ELF.cream, ELF.pink, ELF.violet][i % 3]));
  if (keep) turrets(s, tc, y, cz, wide, lamp);
  // Three boughs, each with a crown of its own.
  const boughs = keep ? [[-0.98, top + 0.32, -0.62, 0.86], [1.0, top + 0.2, -0.66, 0.82], [0, top + 0.72, -0.2, 1.3]] : [[-0.95, top + 0.42, 0.28, 0.98], [1.02, top + 0.12, 0.2, 0.86], [0.08, top + 0.95, -0.62, 1.14]];
  boughs.forEach(([x, h, z, r], i) => {
    s.add(limb([[x * 0.3, top - 0.35, cz + (z - cz) * 0.3], [x * 0.72, top + (h - top) * 0.3, cz + (z - cz) * 0.7], [x, h - 0.08, z]], 0.4, r * 0.18, ELF.wood, { segs: 10, steps: 6 }));
    const peak = crown(s, x, h, z, r, tc, { turn: x, leaves: r > 1 ? 11 : 9, blossoms: keep ? 5 : 0 });
    for (const a of [-0.7, 0.9]) lamp(lantern(sin(a) * r * 0.72, h - 0.02, cos(a) * r * 0.72, 1.1, 0.12), 0, x, z);
    if (i === 2) pennon(s, 9.5 + x / PITCH, 9.5 + z / PITCH, peak - 0.02, keep ? 0.75 : 0.6, tc, keep ? 1.6 : 1.3, [ELF.cream, tc.main]);
  });
  return { ...s.done(keep ? 4.7 : 3.7), movers: [lights(glow)], halos: [{ at: [0, y + 0.6, front + 0.3], size: 1.2, color: [1, 0.5, 0.1, 0.22] }] };
}

/** What makes a Crown Oak: a gallery round the trunk, five little houses on boughs, banners. */
function turrets(s, tc, y, cz, wide, lamp) {
  const h = 1.74;
  const r = wide(h);
  s.add(cyl(r + 0.2, r + 0.04, 0.12, 28, ELF.woodDark, { y: y + h - 0.1, z: cz }), cyl(r + 0.36, r + 0.3, 0.07, 28, ELF.cream, { y: y + h, z: cz }));
  railing(s, y + h + 0.03, r + 0.31, 18, 0, cz);
  // Upstairs: a door on to the gallery with a window to each side.
  s.add(around(0, 0, cz, arch(0.42, 0.6, 0.12, ELF.cream, { y: y + h, z: r - 0.03 }), arch(0.31, 0.53, 0.14, ELF.woodDark, { y: y + h, z: r - 0.03 })));
  for (const a of [-0.52, 0.52, -1.6, 1.6]) lamp(porthole(0, y + h + 0.42, r + 0.03, 0.14), a, 0, cz);
  for (const a of [-1.05, 1.05, -2.0, 2.0, PI]) {
    const out = r + 0.52;
    const up = y + h + 0.42;
    s.add(around(a, 0, cz, limb([[0, y + h - 0.35, r - 0.1], [0, y + h + 0.02, r + 0.38], [0, up, out]], 0.13, 0.12, ELF.wood)));
    s.add(around(a, 0, cz, cyl(0.24, 0.2, 0.08, 14, ELF.woodDark, { y: up + 0.02, z: out }), cyl(0.21, 0.21, 0.32, 14, ELF.cream, { y: up + 0.22, z: out })));
    lamp(porthole(0, up + 0.23, out + 0.19, 0.09, ELF.woodLight), a, 0, cz);
    s.add(...bell(tc, 0.36, 7).map((g) => g.translate(0, up + 0.52, out).rotateY(a).translate(0, 0, cz)));
    lamp(lantern(0, up + 0.05, out + 0.24, 0.9, 0.04), a, 0, cz);
  }
  for (const a of [-0.42, 0.42]) s.add(around(a, 0, cz, leafBanner(0, y + h - 0.12, r + 0.13, 0.36, 0.78, tc)));
}

// ---- the Berry Garden ------------------------------------------------------------------

function farm(tc) {
  const s = new Site(2);
  const glow = [];
  const lamp = lamps(s, glow);
  s.plates(0, 0, 5, 10, C.reddishBrown);
  s.plates(5, 0, 5, 10, (x, z) => (z ? C.tan : C.darkTan));
  const y = PLATE;
  // Rows of trellises, heavy with berries.
  const row = (x, z, w, berry) => {
    const [px, pz] = [s.at(x), s.at(z)];
    s.add(...[-1, 1].map((k) => cyl(0.022, 0.026, 0.5, 6, ELF.woodLight, { x: px + (k * w) / 2, y: y + 0.25, z: pz })), ...[0.2, 0.42].map((h) => cyl(0.012, 0.012, w, 5, ELF.woodLight, { x: px, y: y + h, z: pz, rz: PI / 2 })));
    const n = Math.round(w / 0.26);
    for (let i = 0; i < n; i++) {
      const cx = px + ((i + 0.5) / n - 0.5) * w;
      const up = y + 0.24 + (i % 2) * 0.08;
      const green = i % 2 ? ELF.moss : ELF.leaf;
      s.add(sphere(0.14, green, { x: cx, y: up, z: pz, sz: 0.62, sy: 1.15 }, 9, 6), ...[0, 1, 2, 3, 4].map((k) => sphere(0.04, berry, { x: cx + (hash(i * 5 + k) - 0.5) * 0.2, y: up + 0.02 + (k % 3) * 0.055, z: pz + 0.1 - k * 0.022 + (k > 2 ? -0.1 : 0) }, 7, 5)));
    }
  };
  const RED = '#d3262e';
  const BLUE = '#3b4fc0';
  row(2, 0.8, 0.86, RED);
  row(2, 3.3, 0.86, BLUE);
  row(2, 5.8, 0.86, RED);
  row(2, 8.4, 0.86, BLUE);
  // The hut, under a flower turned upside down.
  const [hx, hz] = [s.at(6.9), s.at(3)];
  s.drum(6.9, 3, 2.1, 3, y, (c) => (c ? ELF.cream : ELF.stone), 18);
  for (let i = 0; i < 9; i++) if (i % 9) s.add(around((i / 9) * TURN, hx, hz, limb([[0, y, 0.45], [0, y + 0.4, 0.42], [0, y + 0.74, 0.44]], 0.045, 0.035, ELF.wood, { segs: 6, steps: 3 })));
  s.add(around(0, hx, hz, arch(0.34, 0.48, 0.12, ELF.wood, { y, z: 0.36 }), arch(0.26, 0.42, 0.14, ELF.woodDark, { y, z: 0.36 }), sphere(0.02, ELF.silver, { x: 0.07, y: y + 0.2, z: 0.51 }, 7, 5)));
  lamp(porthole(0, y + 0.42, 0.41, 0.1, ELF.woodLight), 0.95, hx, hz);
  lamp(porthole(0, y + 0.42, 0.41, 0.1, ELF.woodLight), -0.95, hx, hz);
  for (const g of bell(tc, 0.72, 8)) s.add(g.translate(hx, y + 1.06, hz));
  // A basket of what has been picked, a trellis by the path and a lantern on a stick.
  const [bx, bz] = [s.at(5.9), s.at(7.3)];
  s.add(cyl(0.14, 0.1, 0.13, 12, ELF.woodLight, { x: bx, y: y + 0.065, z: bz }), torus(0.13, 0.018, ELF.woodDark, { x: bx, y: y + 0.13, z: bz, rx: PI / 2 }), ...[0, 1, 2, 3, 4, 5].map((i) => sphere(0.045, i % 2 ? RED : BLUE, { x: bx + sin(i * 1.2) * 0.07, y: y + 0.15 + (i === 5 ? 0.04 : 0), z: bz + cos(i * 1.2) * 0.07 }, 7, 5)));
  s.add(limb([[s.at(8.8), y, s.at(8.8)], [s.at(8.8), y + 0.42, s.at(8.8)], [s.at(8.3), y + 0.56, s.at(8.8)]], 0.026, 0.016, ELF.woodDark, { segs: 6 }));
  lamp(lantern(s.at(8.3), y + 0.56, s.at(8.8), 1, 0.05));
  for (const [x, z, c] of [[9.3, 7.2, ELF.pink], [7.4, 9.2, ELF.cream], [5.2, 9.2, ELF.violet]]) s.add(blossom(s.at(x), y + 0.02, s.at(z), 0.07, c));
  return { ...s.done(1.5), movers: [lights(glow)] };
}

// ---- the Muster Glade ----------------------------------------------------------------------

/** A spear with a head like a leaf, standing at (x, z) and leaning back. */
const spear = (x, y, z, h, lean) => merge([cyl(0.014, 0.014, h, 6, ELF.woodLight, { y: h / 2 }), cyl(0.002, 0.036, 0.15, 6, ELF.silver, { y: h + 0.06, sz: 0.4 })]).rotateX(lean).translate(x, y, z);

function barracks(tc) {
  const s = new Site(3);
  const glow = [];
  const lamp = lamps(s, glow);
  s.plates(0, 0, 15, 9, (x, z) => ((x + z) % 10 ? ELF.stoneDark : ELF.stone), 0, 5, false);
  s.plates(0, 9, 15, 6, C.tan);
  const y = PLATE;
  const cz = s.at(4.4);
  const HALF = 0.74; // from the middle of the hall to its walls
  // Walls of cream boards with round windows; the middle of the front is open.
  for (let i = 0; i < 5; i++) {
    const x = -1 + i * 0.5;
    s.add(rbox(0.49, 0.94, 0.08, ELF.cream, { x, y: y + 0.47, z: cz - HALF + 0.06 }, 0.012));
    if (i !== 2) {
      s.add(rbox(0.49, 0.94, 0.08, ELF.cream, { x, y: y + 0.47, z: cz + HALF - 0.06 }, 0.012), rbox(0.5, 0.2, 0.12, ELF.stone, { x, y: y + 0.1, z: cz + HALF - 0.06 }, 0.02));
      lamp(porthole(x, y + 0.6, cz + HALF - 0.02, 0.13, ELF.woodLight));
    } else s.add(rbox(0.5, 1.2, 0.05, '#2a1c12', { x, y: y + 0.6, z: cz + HALF - 0.4 }, 0.01));
  }
  for (const k of [-1, 1]) s.add(rbox(0.08, 1.1, 1.36, ELF.cream, { x: k * 1.24, y: y + 0.55, z: cz }, 0.012));
  // Six trees, bent over and grown together at the top.
  for (let i = 0; i < 6; i++) {
    const x = -1.25 + i * 0.5;
    const main = i === 2 || i === 3;
    s.add(limb([[x, y, cz - HALF], [x, y + 0.85, cz - HALF + 0.02], [x, y + 1.44, cz], [x, y + 0.85, cz + HALF - 0.02], [x, y, cz + HALF]], main ? 0.1 : 0.08, main ? 0.1 : 0.08, i % 2 ? ELF.wood : ELF.woodDark, { steps: 12 }));
    s.add(sphere(0.13, ELF.woodDark, { x, y: y + 0.03, z: cz + HALF, sy: 0.6 }, 9, 6));
  }
  // One enormous leaf for a roof, moulded in rows, and two that didn't grow as much.
  const L = 3.3;
  const W = 2.3;
  const bend = { thick: 0.05, pitch: 0.2, curl: -0.36, cup: -0.5 };
  const lie = (g) => g.rotateY(PI / 2).translate(-L / 2 + 0.05, y + 1.49, cz);
  for (const k of [-1, 1]) s.add(leaf(1.5, 0.95, k < 0 ? ELF.moss : ELF.leaf, { pitch: 0.02, curl: -0.5, cup: -0.3, rib: ELF.cream }).rotateY(PI / 2 + k * 0.52).translate(-L / 2 + 0.12, y + 1.4, cz));
  const ROWS = 6;
  for (let i = 0; i < ROWS; i++) s.add(lie(leaf(L, W, tc.main, { ...bend, from: i / ROWS + (i ? 0.003 : 0), to: (i + 1) / ROWS - 0.003, nu: 3, nv: 8 })));
  s.add(lie(veins(L, W, tc.light, bend)));
  s.add(limb([[-L / 2 + 0.16, y + 1.52, cz], [-L / 2 - 0.02, y + 1.5, cz], [-L / 2 - 0.06, y + 1.66, cz], [-L / 2 + 0.04, y + 1.8, cz]], 0.06, 0.045, ELF.moss, { segs: 7 }));
  // The yard: spears in a rack, a target of straw, a shield to hit.
  const rz = s.at(11.6);
  s.add(...[0.6, 4.4].map((x) => cyl(0.03, 0.035, 0.4, 7, ELF.woodDark, { x: s.at(x), y: y + 0.2, z: rz })), rbox(0.86, 0.045, 0.045, ELF.woodLight, { x: s.at(2.5), y: y + 0.36, z: rz }, 0.01));
  for (let i = 0; i < 4; i++) s.add(spear(s.at(1.3 + i * 0.8), y, rz + 0.1, 0.72, -0.2));
  const tx = s.at(11.6);
  const tz = s.at(12);
  s.add(...[-1, 1].map((k) => cyl(0.022, 0.026, 0.66, 6, ELF.woodDark, { x: tx + k * 0.13, y: y + 0.31, z: tz - 0.06, rz: k * 0.22, rx: -0.12 })), ...[[0.27, '#d9b45a'], [0.19, ELF.cream], [0.11, tc.main], [0.04, C.yellow]].map(([r, c], i) => cyl(r, r, 0.09 + i * 0.014, 18, c, { x: tx, y: y + 0.42, z: tz, rx: PI / 2 - 0.12 })));
  s.add(merge([cyl(0.008, 0.008, 0.3, 5, ELF.woodLight, {}), leaf(0.09, 0.07, C.white, { nu: 3 }).translate(0, 0.1, 0)]).rotateX(1.3).translate(tx + 0.07, y + 0.5, tz + 0.18));
  s.add(sphere(0.12, ELF.moss, { x: s.at(7.6), y: y + 0.05, z: s.at(13.7) }, 9, 6), blossom(s.at(7.6), y + 0.16, s.at(13.7), 0.07, ELF.pink));
  pennon(s, 0.3, 9.7, y, 1.25, tc, 1.25);
  pennon(s, 13.2, 9.7, y, 1.25, tc, 1.25);
  return { ...s.done(2.1), movers: [lights(glow)] };
}

// ---- the Bowyer -----------------------------------------------------------------------------

function lumbermill(tc) {
  const s = new Site(3);
  s.plates(0, 0, 15, 15, (x) => (x < 9 ? C.darkTan : C.tan));
  const y = PLATE;
  const cx = s.at(4.5);
  const WIDE = 0.98;
  const wall = 0.82;
  const RISE = 0.74;
  // The bow's own curve is the roof's: height above the eaves, from tip to tip (-1 to 1).
  const curve = (t) => RISE * (1 - Math.abs(t) ** 1.8);
  for (const x of [-1, 1]) for (const z of [0.6, 6, 12]) s.add(limb([[cx + x * WIDE * 0.9, y, s.at(z)], [cx + x * WIDE * 0.96, y + wall * 0.5, s.at(z)], [cx + x * WIDE * 0.88, y + wall + 0.05, s.at(z)]], 0.085, 0.065, ELF.woodDark, { segs: 7, steps: 4 }));
  for (let i = 0; i < 5; i++) s.add(rbox(WIDE * 1.7, 0.15, 0.06, i % 2 ? ELF.woodLight : ELF.wood, { x: cx, y: y + 0.09 + i * 0.158, z: s.at(0.6) }, 0.012));
  for (const x of [-1, 1]) for (let i = 0; i < 2; i++) s.add(rbox(0.05, 0.15, 1.08, i ? ELF.woodLight : ELF.wood, { x: cx + x * WIDE * 0.92, y: y + 0.09 + i * 0.158, z: s.at(3.3) }, 0.012));
  // Inside: a bench with a stave on it.
  s.add(rbox(1.0, 0.07, 0.34, ELF.woodLight, { x: cx, y: y + 0.34, z: s.at(9) }, 0.012), ...[-0.4, 0.4].map((dx) => rbox(0.08, 0.3, 0.28, ELF.woodDark, { x: cx + dx, y: y + 0.15, z: s.at(9) }, 0.012)), limb([[cx - 0.46, y + 0.41, s.at(9.2)], [cx, y + 0.52, s.at(9.2)], [cx + 0.46, y + 0.41, s.at(9.2)]], 0.03, 0.03, '#e0bd80', { segs: 6 }));
  // Staves for shingles, bent over the ridge.
  const LATHS = 9;
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < LATHS; i++) {
      const [t0, t1] = [(i / LATHS) * 2 - 1, ((i + 1) / LATHS) * 2 - 1];
      const [h0, h1] = [curve(t0), curve(t1)];
      const w = Math.hypot((t1 - t0) * WIDE, h1 - h0);
      s.add(rbox(w + 0.012, 0.055, 0.76 - 0.01, (i + j) % 4 === 1 ? tc.dark : tc.main, { x: cx + ((t0 + t1) / 2) * WIDE, y: y + wall + 0.05 + (h0 + h1) / 2, z: s.at(1.4 + j * 3.8), rz: Math.atan2(h1 - h0, (t1 - t0) * WIDE) }, 0.014));
    }
  }
  bow(s, tc, cx, y + wall + 0.06, s.at(12.6), WIDE, RISE);
  // Logs at the back, staves put up to dry, shavings everywhere.
  for (const [k, n] of [[0, 3], [1, 2], [2, 1]]) for (let i = 0; i < n; i++) s.log(12.2, 1.4 + i * 1.15 + k * 0.57, y + k * 0.19, 4.6, 0.11, false, i % 2 ? ELF.wood : ELF.woodDark);
  const rz = s.at(6.2);
  s.add(...[10.4, 14].map((x) => cyl(0.03, 0.035, 0.7, 7, ELF.woodDark, { x: s.at(x), y: y + 0.35, z: rz })), cyl(0.024, 0.024, 0.82, 7, ELF.wood, { x: s.at(12.2), y: y + 0.64, z: rz, rz: PI / 2 }));
  for (let i = 0; i < 5; i++) {
    const x = s.at(10.8 + i * 0.7);
    s.add(limb([[x, y, rz + 0.3], [x, y + 0.42, rz + 0.17], [x, y + 0.88, rz - 0.04]], 0.026, 0.018, i % 2 ? '#e0bd80' : ELF.woodLight, { segs: 6, steps: 5 }));
  }
  for (let i = 0; i < 9; i++) s.add(torus(0.045 + (i % 3) * 0.012, 0.012, i % 2 ? '#ecd09a' : C.tan, { x: s.at(9.6 + hash(i * 3) * 4.6), y: y + 0.05, z: s.at(9.8 + hash(i * 7) * 4.4), rx: 0.5 + hash(i) * 2, ry: i }, 4.6));
  // The shaving wheel on its trestle: somebody always leaves it turning.
  const at = [s.at(12.4), y + 0.42, s.at(11)];
  for (const k of [-1, 1]) s.add(...[-1, 1].map((j) => rbox(0.05, 0.52, 0.06, ELF.woodDark, { x: at[0] + k * 0.17, y: y + 0.22, z: at[2] + j * 0.11, rx: -j * 0.46 }, 0.01)));
  s.block(11, 13, 4, 1, 1, ELF.woodLight, y);
  const wheel = merge([cyl(0.33, 0.33, 0.1, 22, ELF.stone, { rz: PI / 2 }), cyl(0.27, 0.27, 0.112, 20, ELF.stoneDark, { rz: PI / 2 }), cyl(0.05, 0.05, 0.5, 8, ELF.silver, { rz: PI / 2 }), ...[0, 1, 2].map((i) => rbox(0.118, 0.5, 0.06, ELF.cream, { rx: (i * PI) / 3 }, 0.008)), rbox(0.03, 0.2, 0.04, ELF.woodLight, { x: 0.25, y: 0.08 }, 0.008), cyl(0.018, 0.018, 0.13, 6, tc.main, { x: 0.31, y: 0.16, rz: PI / 2 })]);
  return { ...s.done(2.0), movers: [{ geometry: wheel, at, move: (mesh, clock, b) => { mesh.rotation.x = clock * 1.6 + b.id; } }] };
}

/** The sign of the house: a strung bow as wide as it, with an arrow on the string. */
function bow(s, tc, x, y, z, wide, rise) {
  const lay = (g) => g.translate(x, y, z);
  for (const k of [-1, 1]) {
    s.add(lay(limb([[0, rise + 0.05, 0], [k * wide * 0.4, rise * 0.86, 0], [k * wide * 0.82, rise * 0.34, 0], [k * wide * 1.02, -0.03, 0], [k * wide * 1.2, 0.1, 0]], 0.1, 0.035, ELF.woodLight, { segs: 9, steps: 12 })));
    s.add(lay(cyl(0.05, 0.05, 0.08, 10, ELF.silver, { x: k * wide * 1.16, y: 0.07, rz: -k * 0.8 })), lay(cyl(0.11, 0.11, 0.035, 12, ELF.silver, { x: k * 0.17, y: rise + 0.01, rz: PI / 2 + k * 0.14 })));
  }
  s.add(lay(cyl(0.108, 0.108, 0.28, 12, tc.dark, { y: rise + 0.045, rz: PI / 2 })), lay(cyl(0.012, 0.012, wide * 2.3, 5, C.white, { y: 0.09, rz: PI / 2 })));
  // The arrow points at the sky, to be on the safe side.
  s.add(lay(merge([cyl(0.024, 0.024, 1.5, 7, ELF.cream, { y: 0.78, z: 0.02 }), cyl(0.003, 0.085, 0.26, 6, ELF.silver, { y: 1.62, z: 0.02, sz: 0.4 }), ...[0, 1, 2].map((i) => leaf(0.26, 0.17, tc.light, { nu: 4 }).rotateX(-PI / 2).translate(0, 0.08, 0.09).rotateY((i * TURN) / 3))])));
}

// ---- the Silversmith ----------------------------------------------------------------------------

function blacksmith(tc) {
  const s = new Site(3);
  const glow = [];
  const lamp = lamps(s, glow);
  s.plates(0, 0, 15, 15, (x, z) => (z < 10 ? ELF.stoneDark : ELF.stone), 0, 5, (x, z) => z === 10 || x === 10);
  const y = PLATE;
  const [cx, cz] = [s.at(5.6), s.at(5.4)];
  const R = 1.0;
  // A round house of field stones laid in courses.
  s.add(cyl(R - 0.07, R - 0.07, 0.8, 24, '#5f5c55', { x: cx, y: y + 0.4, z: cz }));
  const MOUTH = 0.46;
  const DOOR = -0.62;
  const gap = (a, c) => c < 3 && (Math.abs(a - MOUTH) < 0.3 || Math.abs(a - DOOR) < 0.22);
  for (let c = 0; c < 4; c++) {
    for (let i = 0; i < 17; i++) {
      const a = ((i + (c % 2) / 2) / 17) * TURN - PI;
      if (gap(a, c)) continue;
      const tone = hash(c * 17 + i * 5);
      s.add(around(a, cx, cz, rbox(0.36, 0.2, 0.2, tone < 0.3 ? ELF.stoneDark : tone < 0.42 ? ELF.cream : ELF.stone, { y: y + 0.1 + c * 0.205, z: R - 0.05 }, 0.045)));
    }
  }
  s.add(around(DOOR, cx, cz, arch(0.42, 0.62, 0.14, ELF.woodDark, { y, z: R - 0.12 }), arch(0.33, 0.55, 0.16, ELF.woodLight, { y, z: R - 0.12 }), sphere(0.024, ELF.silver, { x: 0.09, y: y + 0.26, z: R + 0.05 }, 7, 5)));
  s.add(around(MOUTH, cx, cz, arch(0.7, 0.68, 0.24, ELF.silver, { y, z: R - 0.12 }), arch(0.52, 0.56, 0.26, C.black, { y, z: R - 0.12 })));
  roots(s, cx, cz, R - 0.1, y, [[-0.1, 1.28], [1.1, 1.42], [-1.2, 1.36], [-2.2, 1.4], [2.3, 1.36]], 0.09);
  // The roof: a ring of green leaves, a ring of broad ones in team colour, a silver knob.
  const eaves = y + 0.84;
  for (let i = 0; i < 11; i++) s.add(leaf(1.24, 0.62, i % 2 ? ELF.moss : ELF.leaf, { pitch: -0.12, curl: -0.62, cup: -0.12, nu: 6 }).rotateY(((i + 0.5) / 11) * TURN).translate(cx, eaves + 0.4, cz));
  for (let i = 0; i < 8; i++) s.add(leaf(1.12, 0.92, tc.main, { pitch: -0.1, curl: -0.66, cup: -0.24, rib: tc.light, nu: 7 }).rotateY((i / 8) * TURN).translate(cx, eaves + 0.47, cz));
  s.add(cyl(0.12, 0.2, 0.08, 14, ELF.silver, { x: cx, y: eaves + 0.5, z: cz }), sphere(0.07, ELF.silver, { x: cx, y: eaves + 0.6, z: cz }, 10, 8));
  // A thin chimney that has given up on being straight.
  let [px, pz, lean] = [s.at(11.6), s.at(2.6), 0];
  s.block(10.6, 1.6, 3, 3, 3, ELF.stoneDark, y);
  for (let c = 0; c < 9; c++) {
    lean = [0.05, -0.12, -0.2, 0.02, 0.2, 0.24, 0.02, -0.16, -0.05][c];
    s.add(cyl(0.15 - c * 0.004, 0.16 - c * 0.004, 0.225, 14, c % 4 === 3 ? ELF.silver : c % 2 ? ELF.stone : ELF.stoneDark, { x: px, y: y + BRICK + 0.11 + c * 0.215, z: pz, rz: -lean }));
    px += lean * 0.2;
  }
  const flue = y + BRICK + 9 * 0.215;
  s.add(cyl(0.2, 0.16, 0.08, 14, ELF.silver, { x: px, y: flue + 0.04, z: pz }), cyl(0.12, 0.12, 0.03, 12, C.black, { x: px, y: flue + 0.075, z: pz }));
  s.smoke.push([px, flue + 0.12, pz, [0.86, 0.92, 0.97, 0.45]]);
  // Silver leaves hung up like chimes on a bent branch.
  const branch = [[s.at(13.6), y, s.at(8)], [s.at(13.8), y + 0.7, s.at(8)], [s.at(12.8), y + 1.06, s.at(8.4)], [s.at(10), y + 1.0, s.at(9)]];
  s.add(limb(branch, 0.07, 0.025, ELF.wood, { steps: 9 }));
  for (let i = 0; i < 5; i++) {
    const x = s.at(12.9 - i * 0.72);
    const z = s.at(8.4 + i * 0.13);
    const drop = 0.16 + (i % 2) * 0.13;
    s.add(cyl(0.006, 0.006, drop, 4, C.white, { x, y: y + 1.04 - drop / 2, z }), leaf(0.27, 0.15, i % 2 ? ELF.silver : '#e4ebee', { nu: 5, rib: ELF.stoneDark, thick: 0.022 }).rotateX(PI / 2).translate(x, y + 1.05 - drop, z));
  }
  // Anvil on a stump, a trough of cooling silver, finished spearheads, a shield.
  const [ax, az] = [s.at(9.8), s.at(12.6)];
  s.add(cyl(0.17, 0.2, 0.26, 12, ELF.woodDark, { x: ax, y: y + 0.13, z: az }), cyl(0.15, 0.15, 0.01, 12, ELF.woodLight, { x: ax, y: y + 0.264, z: az }));
  s.add(rbox(0.16, 0.08, 0.14, C.darkGrey, { x: ax, y: y + 0.3, z: az }, 0.01), rbox(0.42, 0.09, 0.17, C.darkGrey, { x: ax + 0.02, y: y + 0.38, z: az }, 0.02), cyl(0.005, 0.07, 0.17, 10, C.darkGrey, { x: ax - 0.27, y: y + 0.39, z: az, rz: PI / 2 }));
  const [tx, tz] = [s.at(3.2), s.at(12.4)];
  s.add(rbox(0.86, 0.14, 0.36, ELF.stoneDark, { x: tx, y: y + 0.07, z: tz }, 0.03));
  s.add(merge([leaf(0.5, 0.36, tc.main, { cup: 0.25, rib: ELF.cream, nu: 6, thick: 0.04 })]).rotateX(-PI / 2 + 0.3).translate(s.at(12.6), y + 0.02, s.at(12.9)), rbox(0.34, 0.09, 0.08, ELF.woodDark, { x: s.at(12.6), y: y + 0.045, z: s.at(12.6) }, 0.01));
  s.add(...[0, 1, 2].map((i) => cyl(0.002, 0.045, 0.2, 6, ELF.silver, { x: s.at(5.7 + i * 0.5), y: y + 0.1, z: s.at(13.8), sz: 0.4 })));
  lamp(porthole(0, y + 0.5, R - 0.02, 0.12, ELF.woodLight), 1.7, cx, cz);
  lamp(porthole(0, y + 0.5, R - 0.02, 0.12, ELF.woodLight), -1.7, cx, cz);
  glow.push(around(MOUTH, cx, cz, arch(0.44, 0.46, 0.02, BLUE_HOT, { y: y + 0.02, z: R + 0.13 }), arch(0.26, 0.3, 0.03, WHITE_HOT, { y: y + 0.02, z: R + 0.13 })), rbox(0.76, 0.03, 0.26, BLUE_HOT, { x: tx, y: y + 0.14, z: tz }, 0.012), rbox(0.6, 0.03, 0.12, WHITE_HOT, { x: tx, y: y + 0.147, z: tz }, 0.012));
  const [mx, mz] = [cx + sin(MOUTH) * (R + 0.25), cz + cos(MOUTH) * (R + 0.25)];
  return { ...s.done(2.4), movers: [lights(glow)], halos: [{ at: [mx, y + 0.35, mz], size: 1.1, color: [0.3, 0.68, 1, 0.26] }] };
}

// ---- the Watch Tree, and the Thistle Tree ---------------------------------------------------------

/** A round deck of boards at height y with braces under it and a rail round it. */
function lookout(s, y, r, trunk, posts, gate = false) {
  s.add(cyl(r, r - 0.04, 0.07, 22, ELF.woodLight, { y: y + 0.035 }), cyl(r - 0.1, r - 0.24, 0.07, 22, ELF.woodDark, { y: y - 0.03 }));
  for (let i = 0; i < 6; i++) s.add(around((i / 6) * TURN + 0.5, 0, 0, limb([[0, y - 0.46, trunk * 0.8], [0, y - 0.24, (trunk + r) * 0.5], [0, y - 0.02, r - 0.14]], 0.06, 0.04, ELF.wood, { segs: 6, steps: 4 })));
  s.add(...Array.from({ length: 14 }, (_, i) => stud(ELF.woodLight, sin((i / 14) * TURN) * (r - 0.18), y + 0.07, cos((i / 14) * TURN) * (r - 0.18), 8)));
  railing(s, y + 0.07, r - 0.05, posts, 0, 0, gate);
}

function tower(tc, grown = false) {
  const s = new Site(2);
  const glow = [];
  const lamp = lamps(s, glow);
  s.plates(0, 0, 10, 10, C.green);
  const y = PLATE;
  const COURSES = grown ? 6 : 8;
  s.add(cyl(0.8, 0.84, 0.08, 24, ELF.stoneDark, { y: y + 0.04 }));
  stoneRing(s, 0, 0, 0.76, y, 14, 0.34, 0.16);
  const wide = grown ? (h) => 0.46 + 0.2 * Math.exp(-h * 3) : (h) => 0.33 + 0.24 * Math.exp(-h * 2.4);
  for (let c = 0; c < COURSES; c++) s.add(bark(wide((c + 1) * BRICK), wide(c * BRICK), BRICK - 0.008, c % 3 === 1 ? ELF.woodLight : ELF.wood, { flutes: 9, depth: 0.07 }, { y: y + c * BRICK }));
  roots(s, 0, 0, 0.5, y, [[0.75, 0.98], [-0.75, 0.98], [2.3, 0.96], [-2.3, 0.96], [PI, 0.8]], 0.09);
  s.add(arch(0.34, 0.48, 0.2, ELF.cream, { y, z: wide(0.2) - 0.1 }), arch(0.25, 0.41, 0.22, ELF.woodDark, { y, z: wide(0.2) - 0.1 }));
  const deck = y + COURSES * BRICK;
  if (grown) return thistleTree(s, tc, deck, wide, glow, lamp);
  lamp(porthole(0, y + 1.0, wide(1) + 0.02, 0.11), 0.0);
  lookout(s, deck, 0.86, 0.33, 12, true);
  // A rope ladder down the front.
  for (const k of [-1, 1]) s.add(cyl(0.012, 0.012, deck - y + 0.04, 5, ELF.cream, { x: k * 0.13, y: (deck + y) / 2, z: 0.84 }));
  for (let i = 0; i < 9; i++) s.add(cyl(0.02, 0.02, 0.32, 6, i % 2 ? ELF.woodLight : ELF.cream, { y: y + 0.14 + i * 0.21, z: 0.84, rz: PI / 2 + (hash(i * 3) - 0.5) * 0.16 }));
  // The roof: a small flower on a stalk, with a wreath of leaves under it.
  s.add(limb([[0, deck, 0], [0.03, deck + 0.5, 0], [0, deck + 0.98, 0]], 0.1, 0.08, ELF.wood, { segs: 7, steps: 4 }));
  const eaves = deck + 0.92;
  for (let i = 0; i < 7; i++) s.add(leaf(0.8, 0.44, i % 2 ? ELF.moss : ELF.leaf, { pitch: -0.24, curl: -0.6, cup: -0.12, nu: 5 }).rotateY(((i + 0.5) / 7) * TURN).translate(0, eaves + 0.02, 0));
  for (const g of bell(tc, 0.74, 7)) s.add(g.translate(0, eaves + 0.16, 0));
  for (const a of [-0.95, 0.95]) lamp(lantern(0, deck, 0.8, 1.15, 0.08), a);
  for (const a of [-0.36, 0.36]) s.add(around(a, 0, 0, leafBanner(0, deck - 0.02, 0.9, 0.26, 0.6, tc)));
  pennon(s, 4.5, 4.5, eaves + 0.42, 0.42, tc, 1);
  return { ...s.done(3.4), movers: [lights(glow)] };
}

/** The tower with its gun: a stouter tree, open at the top, with petals for battlements. */
function thistleTree(s, tc, deck, wide, glow, lamp) {
  lookout(s, deck, 0.92, 0.46, 10);
  for (let i = 0; i < 10; i++) s.add(leaf(0.42, 0.5, tc.main, { shape: 'petal', pitch: 0.75, curl: -0.5, cup: 0.25, rib: tc.light, nu: 5, thick: 0.04 }).translate(0, 0, 0.76).rotateY((i / 10) * TURN).translate(0, deck + 0.03, 0));
  for (const a of [-0.95, 0.95, PI]) lamp(lantern(0, deck, 0.84, 1.15, 0.08), a);
  lamp(porthole(0, PLATE + 0.92, wide(0.9) + 0.02, 0.13), 0);
  for (const a of [-0.85, 0.85]) s.add(around(a, 0, 0, leafBanner(0, deck - 0.24, wide(1.1) + 0.12, 0.3, 0.62, tc)));
  // Thistle heads waiting their turn.
  for (const [x, z] of [[0.2, 9], [1.1, 9.1], [0.4, 8.1]]) s.add(burr(0.1).translate(s.at(x), PLATE + 0.1, s.at(z)));
  pennon(s, 0.5, 0.5, PLATE, 1.95, tc, 1.1);
  return { ...s.done(2.35), movers: [lights(glow)], gun: thistleGun(tc, deck + 0.07) };
}

function thistleGun(tc, floor) {
  const pitch = 0.44;
  const along = (d) => ({ y: 0.44 + sin(pitch) * d, z: -0.06 + cos(pitch) * d, rx: PI / 2 - pitch });
  const head = [sphere(0.27, ELF.moss, { ...along(-0.02), sy: 1.08 }, 16, 11), cyl(0.2, 0.27, 0.16, 16, tc.main, along(0.24)), cyl(0.3, 0.19, 0.3, 16, '#8458bb', along(0.44))];
  // Scales with thorns on the bulb, and a brush of bristles that opens at the end.
  for (let i = 0; i < 30; i++) {
    const row = i % 3;
    const a = ((i + (row % 2) / 2) / 30) * TURN * 3;
    const lean = 0.62 + row * 0.42;
    head.push(cyl(0.001, 0.045, 0.17, 5, i % 2 ? ELF.leaf : '#4f7436', { y: 0.31 }).rotateX(lean).rotateY(a).rotateX(PI / 2 - pitch).translate(0, along(-0.02).y, along(-0.02).z));
  }
  for (let i = 0; i < 34; i++) {
    const k = Math.sqrt((i + 0.5) / 34);
    const a = i * 2.39996;
    head.push(cyl(0.012, 0.03, 0.34 - k * 0.06, 5, ['#9a78c8', '#c3a2e6', '#7d4fb5'][i % 3], { y: 0.1 }).rotateX(k * 0.62).rotateY(a).translate(sin(a) * k * 0.23, 0.56, cos(a) * k * 0.23).rotateX(PI / 2 - pitch).translate(0, along(0).y, along(0).z));
  }
  // The cradle: a turntable with two forked boughs.
  const cradle = [cyl(0.44, 0.46, 0.07, 22, ELF.woodDark, { y: 0.035 }), cyl(0.36, 0.38, 0.05, 20, ELF.woodLight, { y: 0.08 })];
  for (const k of [-1, 1]) cradle.push(limb([[k * 0.24, 0.05, -0.12], [k * 0.36, 0.26, -0.08], [k * 0.29, 0.46, 0.02], [k * 0.38, 0.6, 0.1]], 0.075, 0.03, ELF.woodLight, { segs: 7, steps: 6 }), cyl(0.055, 0.055, 0.06, 10, ELF.silver, { x: k * 0.31, y: 0.42, z: 0, rz: PI / 2 }));
  const { y: up, z: out } = along(0.72);
  return { geometry: merge([...cradle, ...head]), at: [0, floor, 0], muzzle: [up, out] };
}

// ---- the Hedge ----------------------------------------------------------------------------------------

/** Fills its tile, so that a line of them joins up whichever way it runs. */
function wall(tc) {
  const s = new Site(1);
  const H = 3 * BRICK;
  s.block(0, 0, 5, 5, 1, ELF.woodDark, 0, false);
  s.add(rbox(1, H - PLATE, 1, '#4f7a38', { y: PLATE + (H - PLATE) / 2 }, 0.05));
  // Clipped, but not very evenly: lumps of leaves on every side, studs on top.
  for (let side = 0; side < 4; side++) {
    const lumps = [];
    for (let i = 0; i < 6; i++) lumps.push(sphere(0.19, [ELF.moss, '#5f8c3f', ELF.leaf][Math.floor(hash(i * 7 + side * 13) * 3)], { x: (i % 3) * 0.32 - 0.32, y: 0.24 + Math.floor(i / 3) * 0.3, z: 0.43, sz: 0.55 }, 7, 4));
    for (const [x, h] of [[-0.18, 0.5], [0.3, 0.26]]) lumps.push(cyl(0.002, 0.022, 0.15, 5, ELF.woodDark, { x, y: h, z: 0.56, rx: 1.4 }));
    s.add(merge(lumps).rotateY((side * PI) / 2));
  }
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2 === 0) s.add(cyl(0.12, 0.135, 0.1, 8, (i * 3 + j) % 4 ? ELF.moss : ELF.leaf, { x: s.at(i), y: H + 0.03, z: s.at(j) }), stud((i * 3 + j) % 4 ? ELF.moss : ELF.leaf, s.at(i), H + 0.08, s.at(j), 6));
  // Two stakes and a ribbon hold it up; the blossoms are its own idea.
  for (const [x, z] of [[0.35, 4.3], [3.7, -0.3]]) s.stake(x, z, 0, H + 0.08, ELF.woodLight, ELF.cream, 0.05);
  for (const k of [-1, 1]) s.add(rbox(1.004, 0.13, 0.03, tc.main, { y: 0.56, z: k * 0.535 }, 0.01), rbox(0.03, 0.13, 1.004, tc.main, { x: k * 0.535, y: 0.56 }, 0.01));
  for (const [x, up, z, rx, rz] of [[-0.2, H + 0.1, 0.02, 0, 0], [0.22, H + 0.1, -0.2, 0, 0], [0.2, H + 0.1, 0.4, 0.4, 0], [0.18, 0.3, 0.54, PI / 2, 0], [0.54, 0.32, -0.2, 0, -PI / 2], [-0.54, 0.34, 0.2, 0, PI / 2]]) s.add(blossom(x, up, z, 0.075, C.white, C.yellow, { rx, rz }));
  return s.done(1.0);
}

export const town = { townhall, farm, barracks, lumbermill, blacksmith, tower, wall };
