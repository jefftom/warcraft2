// The elves' younger buildings in bricks: the Willow Dock, the Glasshouse, the Moth
// Loft, the Singing Stones and the Reed Pump. See elf-town.js for the rest and
// harbour.js for what a mover is.

import { hash } from '../../../src/three/geo.js';
import { BRICK, BRICK_COLORS as C, PLATE, cyl, merge, part, rbox, sphere, torus } from './kit.js';
import { Site } from './site.js';
import { quay } from './harbour.js';
import { ELF, acorn, arch, around, bark, bell, blossom, burr, lamps, lantern, leaf, leafBanner, lights, limb, pennon, porthole, roots, stoneRing, veins } from './elf-town-kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const { cos, sin, PI } = Math;
const TURN = PI * 2;
const CLAY = '#b4683f';

/** A clay jar with a cork, `k` times as big as a bucket. */
const jar = (x, y, z, k = 1, band = ELF.cream) =>
  merge([sphere(0.13 * k, CLAY, { x, y: y + 0.13 * k, z, sy: 1.05 }, 12, 8), cyl(0.07 * k, 0.09 * k, 0.07 * k, 10, CLAY, { x, y: y + 0.27 * k, z }), cyl(0.055 * k, 0.05 * k, 0.05 * k, 8, ELF.woodLight, { x, y: y + 0.32 * k, z }), cyl(0.133 * k, 0.133 * k, 0.035 * k, 14, band, { x, y: y + 0.15 * k, z })]);

// ---- the Willow Dock ----------------------------------------------------------------

function shipyard(tc) {
  const s = new Site(3);
  const glow = [];
  const lamp = lamps(s, glow);
  const y = quay(s, [ELF.woodLight, '#c6a468', ELF.wood], ELF.woodDark);
  for (const x of [0.1, 13.9]) for (const z of [0.1, 13.9]) s.add(cyl(0.085, 0.095, 0.24, 9, ELF.woodDark, { x: s.at(x), y: y + 0.12, z: s.at(z) }), sphere(0.09, ELF.silver, { x: s.at(x), y: y + 0.25, z: s.at(z), sy: 0.6 }, 9, 6));
  // A hull is one leaf, curled up over a cradle; the ribs keep it from closing again.
  const hx = s.at(10.4);
  const hz = s.at(7.8);
  for (const dz of [-0.55, 0.05, 0.6]) s.add(...[-1, 1].map((k) => rbox(0.08, 0.34, 0.1, ELF.woodDark, { x: hx + k * 0.24, y: y + 0.14, z: hz + dz, rz: -k * 0.5 }, 0.012)), rbox(0.66, 0.07, 0.12, ELF.wood, { x: hx, y: y + 0.035, z: hz + dz }, 0.012));
  const bend = { thick: 0.05, pitch: -0.12, curl: 0.42, cup: 0.95 };
  const lie = (g) => g.translate(hx, y + 0.24, hz - 1.1);
  for (let i = 0; i < 4; i++) s.add(lie(leaf(2.25, 0.94, i % 2 ? '#7fae4e' : ELF.leaf, { ...bend, from: i / 4, to: (i + 1) / 4 - 0.004, nu: 3, nv: 6 })));
  s.add(lie(veins(2.25, 0.94, ELF.cream, { ...bend, cup: 0.95 }, 5)));
  for (let i = 0; i < 4; i++) {
    const z = hz - 0.6 + i * 0.36;
    const w = [0.36, 0.42, 0.4, 0.32][i];
    s.add(limb([[hx - w, y + 0.8, z], [hx - w * 0.86, y + 0.42, z], [hx, y + 0.24, z], [hx + w * 0.86, y + 0.42, z], [hx + w, y + 0.8, z]], 0.03, 0.03, ELF.woodLight, { segs: 6, steps: 10 }));
  }
  for (const k of [-1, 1]) s.add(limb([[hx + k * 0.28, y + 0.63, hz - 0.82], [hx + k * 0.45, y + 0.63, hz - 0.2], [hx + k * 0.34, y + 0.68, hz + 0.5], [hx, y + 0.72, hz + 1.12]], 0.035, 0.03, tc.main, { segs: 6 }));
  // The sail-makers' corner under a leaf of its own.
  const [ax, az] = [s.at(3), s.at(10.8)];
  s.add(...[[-0.42, -0.42, 0.98], [0.5, -0.36, 0.98], [-0.42, 0.42, 0.78], [0.44, 0.44, 0.78]].map(([dx, dz, h]) => cyl(0.03, 0.036, h, 7, ELF.woodDark, { x: ax + dx, y: y + h / 2, z: az + dz })));
  const roof = { thick: 0.045, pitch: 0.1, curl: -0.3, cup: -0.34 };
  const over = (g) => g.rotateY(PI / 2 - 0.12).rotateX(0.24).translate(ax - 0.92, y + 0.95, az + 0.02);
  s.add(over(leaf(1.95, 1.34, tc.main, { ...roof, nu: 9, nv: 6 })));
  s.add(over(veins(1.95, 1.34, tc.light, roof, 4)));
  s.add(rbox(0.72, 0.05, 0.34, ELF.woodLight, { x: ax, y: y + 0.32, z: az + 0.16 }, 0.012), ...[-0.3, 0.3].map((dx) => rbox(0.06, 0.3, 0.26, ELF.woodDark, { x: ax + dx, y: y + 0.15, z: az + 0.16 }, 0.01)));
  s.add(jar(s.at(6.4), y, s.at(12.9), 0.95), jar(s.at(7.7), y, s.at(13.1), 0.8));
  willow(s, tc, y, lamp);
  // A string of pennants from the willow to a post.
  const [px, pz] = [s.at(13.6), s.at(1.4)];
  s.add(cyl(0.03, 0.036, 1.5, 7, ELF.woodLight, { x: px, y: y + 0.75, z: pz }), sphere(0.05, ELF.silver, { x: px, y: y + 1.52, z: pz }, 8, 6));
  const from = [-0.1, y + 1.75, -0.7];
  const line = (k) => [from[0] + (px - from[0]) * k, from[1] + (y + 1.46 - from[1]) * k - Math.sin(k * PI) * 0.16, from[2] + (pz - from[2]) * k];
  s.add(limb([line(0), line(0.33), line(0.66), line(1)], 0.01, 0.01, ELF.cream, { segs: 4 }));
  for (let i = 1; i < 6; i++) s.add(leaf(0.3, 0.2, i % 2 ? tc.main : tc.light, { thick: 0.022, nu: 4 }).rotateX(PI / 2).translate(...line(i / 6)));
  // Lanterns on bent sticks over the water.
  for (const [x, z, k] of [[0.6, 13.6, 1], [13.3, 13.4, -1]]) {
    s.add(limb([[s.at(x), y, s.at(z)], [s.at(x), y + 0.6, s.at(z)], [s.at(x) + k * 0.16, y + 0.78, s.at(z)]], 0.034, 0.02, ELF.woodDark, { segs: 6 }));
    lamp(lantern(s.at(x) + k * 0.16, y + 0.78, s.at(z), 1.3, 0.05));
  }
  return { ...s.done(2.3), movers: [lights(glow)] };
}

/** It leans out over the work and lets everything hang. */
function willow(s, tc, y, lamp) {
  const [x, z] = [-0.95, -0.95];
  roots(s, x, z, 0.3, y, [[0.6, 0.62], [-0.9, 0.5], [2.4, 0.5], [1.7, 0.66]], 0.08);
  s.add(limb([[x, y - 0.05, z], [x - 0.14, y + 0.65, z + 0.02], [x + 0.08, y + 1.25, z + 0.12], [x + 0.42, y + 1.72, z + 0.3]], 0.33, 0.17, ELF.wood, { segs: 12, steps: 9 }));
  lamp(porthole(x - 0.05, y + 0.62, z + 0.27, 0.13));
  const top = [x + 0.42, y + 1.72, z + 0.32];
  s.add(sphere(0.52, '#4f7a38', { x: top[0], y: top[1], z: top[2], sy: 0.5 }, 16, 8));
  // Four rows of long thin leaves combed down from the top like hair.
  for (const [n, out, len, up, tones] of [[19, 0.4, 1.3, 0, ['#4f7a38', '#5f8c3f']], [15, 0.27, 1.05, 0.13, ['#5f8c3f', ELF.moss]], [11, 0.14, 0.85, 0.23, [ELF.moss, '#5f8c3f']], [7, 0.02, 0.6, 0.29, [ELF.leaf, ELF.moss]]]) {
    for (let i = 0; i < n; i++) {
      const long = len * (0.78 + hash(i * 7 + n) * 0.42);
      s.add(leaf(long, 0.2, tones[i % 2], { pitch: 0.1, curl: -1.75, thick: 0.03, nu: 7, nv: 2 }).translate(0, 0, out).rotateY(((i + hash(i + n) * 0.6) / n) * TURN).translate(top[0], top[1] + up, top[2]));
    }
  }
  for (const a of [0.3, 1.5, -1.0]) lamp(lantern(sin(a) * 0.86, top[1] - 0.05, cos(a) * 0.86, 1.3, 0.4), 0, top[0], top[2]);
}

// ---- the Glasshouse -----------------------------------------------------------------------

function foundry(tc) {
  const s = new Site(3);
  const glow = [];
  s.plates(0, 0, 15, 15, (x, z) => (z === 10 ? C.tan : (x + z) % 10 ? ELF.stoneDark : ELF.stone), 0, 5, (x, z) => z === 10 || x === 10);
  const y = PLATE;
  const cx = -0.34;
  const cz = -0.44;
  const LONG = 2.24;
  const HALF = 0.95;
  const SILL = y + 0.24;
  const HIGH = 1.42;
  // Where the arch is at k: 0 the front sill, 0.5 the ridge, 1 the back sill.
  const vault = (k) => [SILL + HIGH * sin(k * PI) ** 0.86, cz + HALF * cos(k * PI)];
  // Plinth, beds of earth and what is growing in them.
  for (const k of [-1, 1]) s.add(rbox(LONG + 0.1, 0.24, 0.12, ELF.stone, { x: cx, y: y + 0.12, z: cz + k * HALF }, 0.02));
  for (const k of [-1, 1]) s.add(rbox(0.12, 0.24, HALF * 2, ELF.stone, { x: cx + (k * LONG) / 2, y: y + 0.12, z: cz }, 0.02));
  s.add(rbox(LONG - 0.14, 0.12, HALF * 2 - 0.14, C.tan, { x: cx, y: y + 0.06, z: cz }, 0.02));
  s.add(acorn(0.37).rotateX(0.3).translate(cx + 0.42, y + 0.64, cz + 0.3));
  s.add(sphere(0.42, ELF.cream, { x: cx - 0.44, y: y + 0.5, z: cz + 0.24, sy: 0.92 }, 18, 12), cyl(0.2, 0.26, 0.16, 12, ELF.woodLight, { x: cx - 0.44, y: y + 0.12, z: cz + 0.24 }), ...Array.from({ length: 11 }, (_, i) => sphere(0.035 + (i % 3) * 0.014, '#c9a57c', { x: cx - 0.44 + sin(i * 2.4) * 0.41 * cos(i * 0.12), y: y + 0.42 + i * 0.045, z: cz + 0.24 + cos(i * 2.4) * 0.41 * cos(i * 0.12) }, 6, 4)));
  for (let i = 0; i < 6; i++) s.add(...[0, 2.1, 4.2].map((a) => leaf(0.3, 0.17, i % 2 ? ELF.leaf : ELF.moss, { pitch: 0.95, curl: -0.9, nu: 4 }).rotateY(a + i).translate(cx - 0.9 + i * 0.36, y + 0.12, cz - 0.42 - (i % 2) * 0.16)));
  // Silver ribs and bars.
  const RIBS = 5;
  const rib = (x, r) => limb([0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88, 1].map((k) => [x, ...vault(k)]), r, r, ELF.silver, { segs: 6, steps: 16 });
  for (let i = 0; i < RIBS; i++) s.add(rib(cx + (i / (RIBS - 1) - 0.5) * LONG, i % (RIBS - 1) ? 0.034 : 0.048));
  for (const k of [0.17, 0.33, 0.67, 0.83]) s.add(cyl(0.02, 0.02, LONG, 6, ELF.silver, { x: cx, y: vault(k)[0], z: vault(k)[1], rz: PI / 2 }));
  s.add(cyl(0.05, 0.05, LONG + 0.16, 9, ELF.silver, { x: cx, y: vault(0.5)[0] + 0.03, z: cz, rz: PI / 2 }), ...[-1, 1].map((k) => sphere(0.085, ELF.silver, { x: cx + k * (LONG / 2 + 0.1), y: vault(0.5)[0] + 0.03, z: cz }, 10, 7)));
  for (const k of [-1, 1]) for (const [dz, top] of [[-0.42, 0.86], [0, 1], [0.42, 0.86]]) s.add(cyl(0.022, 0.022, HIGH * top, 6, ELF.silver, { x: cx + (k * LONG) / 2, y: SILL + (HIGH * top) / 2, z: cz + dz }));
  // Blinds in team colour, let down as far as whoever is under them likes it.
  const cloth = (x, w, from, to, color) => {
    const geos = [];
    const n = Math.max(2, Math.round(Math.abs(to - from) * 14));
    for (let i = 0; i < n; i++) {
      const [a, b] = [vault(from + ((to - from) * i) / n), vault(from + ((to - from) * (i + 1)) / n)];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      geos.push(rbox(w, 0.035, len + 0.012, color, { x, y: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, rx: -Math.atan2(b[0] - a[0], b[1] - a[1]) }, 0.008));
    }
    // They end in a roll.
    const end = vault(to);
    geos.push(cyl(0.045, 0.045, w, 9, tc.light, { x, y: end[0] + 0.015, z: end[1], rz: PI / 2 }));
    return geos;
  };
  for (let i = 0; i < 4; i++) {
    const x = cx + ((i + 0.5) / 4 - 0.5) * LONG;
    for (const side of [1, -1]) s.add(...cloth(x, LONG / 4 - 0.075, 0.5 - side * 0.02, 0.5 - side * [0.27, 0.12, 0.14, 0.25][side > 0 ? i : 3 - i], tc.main));
  }
  // The stove that keeps it warm.
  const [ox, oz] = [s.at(12.8), s.at(4.4)];
  s.drum(12.8, 4.4, 1.7, 2, y, (c) => (c ? ELF.stone : ELF.stoneDark), 16);
  s.add(cyl(0.12, 0.3, 0.2, 16, ELF.stoneDark, { x: ox, y: y + 2 * BRICK + 0.1, z: oz }), limb([[ox, y + 0.6, oz], [ox + 0.03, y + 1.1, oz - 0.02], [ox - 0.03, y + 1.6, oz], [ox + 0.02, y + 2.05, oz]], 0.105, 0.09, ELF.silver, { segs: 9 }), cyl(0.15, 0.11, 0.07, 12, ELF.silver, { x: ox + 0.02, y: y + 2.08, z: oz }), cyl(0.09, 0.09, 0.02, 10, C.black, { x: ox + 0.02, y: y + 2.115, z: oz }));
  s.add(arch(0.3, 0.32, 0.06, C.black, { x: ox, y: y + 0.05, z: oz + 0.31 }));
  s.smoke.push([ox + 0.02, y + 2.15, oz]);
  // The yard: an acorn ready to go, thistles in pots, a silver can.
  s.add(rbox(0.6, 0.07, 0.5, ELF.woodLight, { x: s.at(12.2), y: y + 0.14, z: s.at(11.6) }, 0.014), ...[[-0.22, -0.18], [0.22, -0.18], [-0.22, 0.18], [0.22, 0.18]].map(([dx, dz]) => cyl(0.09, 0.09, 0.05, 12, ELF.woodDark, { x: s.at(12.2) + dx * 1.5, y: y + 0.09, z: s.at(11.6) + dz, rz: PI / 2 })));
  s.add(acorn(0.25).rotateX(1.2).rotateY(0.5).translate(s.at(12.2), y + 0.42, s.at(11.6)));
  for (const [x, z, r] of [[1, 12.6, 0.14], [2.8, 12.9, 0.12], [4.5, 12.6, 0.15]]) s.add(cyl(0.12, 0.085, 0.17, 12, CLAY, { x: s.at(x), y: y + 0.085, z: s.at(z) }), cyl(0.018, 0.018, 0.2, 6, ELF.moss, { x: s.at(x), y: y + 0.25, z: s.at(z) }), burr(r).translate(s.at(x), y + 0.34 + r * 0.6, s.at(z)));
  s.add(cyl(0.1, 0.12, 0.2, 14, ELF.silver, { x: s.at(7), y: y + 0.1, z: s.at(12.6) }), limb([[s.at(7) + 0.08, y + 0.08, s.at(12.6)], [s.at(7) + 0.2, y + 0.16, s.at(12.6)], [s.at(7) + 0.27, y + 0.29, s.at(12.6)]], 0.026, 0.02, ELF.silver, { segs: 6 }), torus(0.09, 0.016, ELF.silver, { x: s.at(7) - 0.12, y: y + 0.14, z: s.at(12.6) }));
  pennon(s, 9.2, 13.6, y, 1.1, tc, 1.25);
  // Lamps among the leaves, and the fire.
  for (const [dx, dz] of [[-0.78, -0.1], [0.05, 0.05], [0.95, -0.1]]) {
    const [solid, light] = lantern(cx + dx, vault(0.5)[0], cz + dz, 1.1, 0.34);
    s.add(solid);
    glow.push(light);
  }
  glow.push(rbox(LONG - 0.2, 0.05, 0.05, ELF.amber, { x: cx, y: y + 0.27, z: cz - HALF + 0.12 }, 0.012), arch(0.2, 0.22, 0.03, '#ff8a1f', { x: ox, y: y + 0.06, z: oz + 0.35 }), arch(0.1, 0.13, 0.04, ELF.pale, { x: ox, y: y + 0.06, z: oz + 0.35 }));
  // Panes: one for every gap between the bars.
  const panes = [];
  const lines = [0.015, 0.17, 0.33, 0.5, 0.67, 0.83, 0.985];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 6; j++) {
      const [a, b] = [vault(lines[j]), vault(lines[j + 1])];
      panes.push(rbox(LONG / 4 - 0.06, 0.016, Math.hypot(b[0] - a[0], b[1] - a[1]) - 0.03, (i + j) % 3 ? '#cdeaf2' : '#a9d8e6', { x: cx + ((i + 0.5) / 4 - 0.5) * LONG, y: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, rx: -Math.atan2(b[0] - a[0], b[1] - a[1]) }, 0.004));
    }
  }
  for (const k of [-1, 1]) for (const [dz, top] of [[-0.63, 0.62], [-0.21, 0.92], [0.21, 0.92], [0.63, 0.62]]) panes.push(rbox(0.016, HIGH * top, 0.38, '#cdeaf2', { x: cx + (k * LONG) / 2, y: SILL + (HIGH * top) / 2, z: cz + dz }, 0.004));
  return { ...s.done(2.6), movers: [lights(glow), { geometry: merge(panes), at: [0, 0, 0], glass: true }], halos: [{ at: [cx, y + 0.8, cz + 0.2], size: 1.8, color: [1, 0.55, 0.14, 0.12] }] };
}

// ---- the Moth Loft -------------------------------------------------------------------------------

/** Somebody's bed for the winter, hanging from (x, y, z). */
const cocoon = (x, y, z, k = 1) => merge([cyl(0.007, 0.007, 0.16, 4, ELF.cream, { x, y: y - 0.08, z }), sphere(0.105 * k, ELF.cream, { x, y: y - 0.16 - 0.19 * k, z, sy: 1.9 }, 11, 8), ...[-0.1, 0.0, 0.1].map((d) => torus(0.1 * k * (1 - Math.abs(d) * 1.4), 0.014, '#d8c39a', { x, y: y - 0.16 - 0.19 * k + d * k, z, rx: PI / 2 + 0.25 }))]);

function roost(tc) {
  const s = new Site(3);
  const glow = [];
  const lamp = lamps(s, glow);
  s.plates(0, 0, 15, 15, (x, z) => ((x + z) % 10 ? C.green : C.darkGreen), 0, 5, (x, z) => x !== 5 || z !== 5);
  const y = PLATE;
  s.add(cyl(1.02, 1.06, 0.1, 28, ELF.stoneDark, { y: y + 0.05 }));
  stoneRing(s, 0, 0, 0.98, y, 17, 0.36, 0.18);
  // A tree as straight as a mast.
  const wide = (h) => 0.3 + 0.3 * Math.exp(-h * 2.2) - h * 0.03;
  const COURSES = 13;
  for (let c = 0; c < COURSES; c++) s.add(bark(wide((c + 1) * BRICK), wide(c * BRICK), BRICK - 0.008, c % 3 === 1 ? ELF.woodLight : ELF.wood, { flutes: 9, depth: 0.07 }, { y: y + c * BRICK }));
  roots(s, 0, 0, 0.5, y, [[0.7, 1.24], [-0.7, 1.24], [1.7, 1.2], [-1.7, 1.2], [2.7, 1.2], [-2.7, 1.2]], 0.11);
  s.add(arch(0.42, 0.56, 0.2, ELF.cream, { y, z: 0.42 }), arch(0.31, 0.48, 0.22, ELF.woodDark, { y, z: 0.42 }));
  // The loft: a round house halfway up, all doors, with a plank before each.
  const floor = y + 1.12;
  s.add(cyl(0.72, 0.42, 0.18, 22, ELF.woodDark, { y: floor - 0.09 }));
  for (let c = 0; c < 3; c++) s.add(cyl(c === 2 ? 0.58 : 0.66, 0.66, BRICK - 0.008, 22, c % 2 ? ELF.cream : '#e2d3b2', { y: floor + (c + 0.5) * BRICK }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TURN;
    if (i !== 3) lamp(porthole(0, floor + 0.38, 0.65, 0.2, ELF.woodLight), a);
    s.add(around(a + PI / 6, 0, 0, cyl(0.045, 0.045, 0.6, 7, ELF.woodDark, { y: floor + 0.3, z: 0.66 })));
    if (i % 2) continue;
    s.add(around(a, 0, 0, rbox(0.3, 0.05, 0.62, ELF.woodLight, { y: floor + 0.08, z: 0.94 }, 0.012), rbox(0.31, 0.055, 0.06, tc.main, { y: floor + 0.08, z: 1.22 }, 0.01), rbox(0.05, 0.05, 0.5, ELF.woodDark, { y: floor - 0.08, z: 0.88, rx: -0.5 }, 0.01)));
  }
  for (const g of bell(tc, 0.98, 8).slice(0, 8)) s.add(g.translate(0, floor + 1.12, 0));
  s.add(cyl(0.26, 0.34, 0.1, 14, ELF.moss, { y: floor + 1.12 }));
  // Boughs under the lamp, and those who sleep there.
  const high = y + (COURSES - 2) * BRICK;
  for (const [a, out, k] of [[0.62, 0.98, 1.1], [-0.62, 0.98, 1], [1.75, 0.86, 1], [-1.75, 0.88, 1.15], [PI, 0.8, 1]]) {
    const at = (r, h) => [sin(a) * r, high + h, cos(a) * r];
    s.add(limb([at(0.1, -0.2), at(out * 0.55, 0.12), at(out, 0.06)], 0.08, 0.035, ELF.wood, { segs: 7, steps: 6 }), leaf(0.36, 0.22, ELF.leaf, { pitch: 0.5, curl: -0.7, nu: 5 }).rotateY(a + 0.5).translate(...at(out * 0.7, 0.1)), leaf(0.3, 0.2, ELF.moss, { pitch: 0.4, curl: -0.7, nu: 5 }).rotateY(a - 0.5).translate(...at(out * 0.92, 0.06)));
    s.add(cocoon(...at(out, 0.06), k));
  }
  // The one lamp.
  const L = y + COURSES * BRICK + 0.42;
  const R = 0.38;
  s.add(cyl(0.24, 0.2, 0.09, 14, ELF.silver, { y: L - R - 0.02 }));
  for (let i = 0; i < 3; i++) s.add(torus(R + 0.022, 0.02, ELF.silver, { y: L, ry: (i * PI) / 3 }));
  s.add(torus(R + 0.022, 0.022, ELF.silver, { y: L, rx: PI / 2 }));
  glow.push(sphere(R, ELF.amber, { y: L }, 20, 14), ...Array.from({ length: 6 }, (_, i) => sphere(0.13, ELF.pale, { x: sin((i + 0.5) * 1.0472) * 0.27, y: L - 0.02, z: cos((i + 0.5) * 1.0472) * 0.27, sy: 1.3 }, 8, 6)));
  for (let i = 0; i < 6; i++) s.add(leaf(0.44, 0.34, tc.main, { shape: 'petal', pitch: 0.05, curl: -0.9, rib: tc.light, nu: 5 }).rotateY((i / 6) * TURN).translate(0, L + R + 0.03, 0));
  s.add(cyl(0.07, 0.1, 0.09, 10, ELF.silver, { y: L + R + 0.07 }), sphere(0.055, ELF.silver, { y: L + R + 0.15 }, 9, 6));
  // One moth who couldn't wait, saucers of nectar, night flowers.
  s.add(...moth(tc).map((g) => around(2.094, 0, 0, g.translate(0.02, floor + 0.12, 1.06))));
  for (const [x, z, c] of [[1.2, 12.4, ELF.pink], [2.6, 13.4, ELF.cream], [12.8, 12.6, ELF.violet], [11.6, 13.6, ELF.cream], [1.4, 1.6, ELF.cream], [13, 2, ELF.pink]]) s.add(sphere(0.17, hash(x) < 0.5 ? ELF.moss : ELF.leaf, { x: s.at(x), y: y + 0.05, z: s.at(z), sy: 0.8 }, 10, 6), blossom(s.at(x), y + 0.18, s.at(z), 0.1, c), blossom(s.at(x) + 0.14, y + 0.1, s.at(z) + 0.1, 0.07, ELF.cream, C.yellow, { rx: 0.6 }));
  pennon(s, 0.5, 10.6, y, 1.5, tc, 1.4);
  pennon(s, 12.6, 10.6, y, 1.5, tc, 1.4);
  return { ...s.done(4.0), movers: [lights(glow)], halos: [{ at: [0, L - 0.2, 0], size: 2.0, color: [1, 0.55, 0.14, 0.15] }] };
}

/** A small moth sitting with its wings half open, looking to +Z. */
function moth(tc) {
  const wing = (k) => leaf(0.3, 0.24, ELF.cream, { shape: 'petal', nu: 5, pitch: 0.25 }).rotateY(k * 2.2);
  return [wing(1), wing(-1), merge([sphere(0.06, '#cdb48a', { y: 0.06, sz: 1.7 }, 9, 6), sphere(0.05, ELF.cream, { y: 0.09, z: 0.09 }, 8, 6), ...[-1, 1].map((k) => cyl(0.035, 0.035, 0.012, 10, tc.main, { x: k * 0.15, y: 0.075, z: -0.12, rz: k * 0.2 })), ...[-1, 1].map((k) => limb([[k * 0.02, 0.12, 0.12], [k * 0.06, 0.2, 0.17], [k * 0.13, 0.22, 0.2]], 0.012, 0.006, ELF.woodDark, { segs: 4, steps: 4 }))])];
}

// ---- the Singing Stones ----------------------------------------------------------------------------

const SONG = '#7fe8c4';
const SONG_PALE = '#d8fff0';

/** A standing stone, thinner toward the top and not quite straight. */
function menhir(w, h, d, color, seed) {
  const g = new RoundedBoxGeometry(w, h, d, 2, 0.075);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const up = pos.getY(i) / h + 0.5;
    const k = 1.06 - up * 0.32;
    pos.setX(i, pos.getX(i) * k + up * (hash(seed) - 0.5) * 0.16);
    pos.setZ(i, pos.getZ(i) * k);
    // Tops are broken off at a slant.
    pos.setY(i, pos.getY(i) + h / 2 + (up > 0.8 ? pos.getX(i) * (hash(seed + 3) - 0.5) * 0.9 : 0));
  }
  g.computeVertexNormals();
  return part(g, color);
}

/** A swirl as wide as 2r, carved on a face that looks to +Z. */
const swirl = (r, turns, color, thick) => limb(Array.from({ length: 13 }, (_, i) => { const k = i / 12; return [cos(k * TURN * turns) * r * (1 - k * 0.92), sin(k * TURN * turns) * r * (1 - k * 0.92), 0]; }), thick, thick * 0.6, color, { segs: 5, steps: 22 });

function sanctum(tc) {
  const s = new Site(3);
  const glow = [];
  s.plates(0, 0, 15, 15, (x, z) => (x === 5 && z === 10 ? C.tan : (x + z) % 10 ? C.green : C.darkGreen), 0, 5, (x, z) => x !== 5 || z !== 5);
  const y = PLATE;
  const cz = 0.05;
  // The stage: a low round of stone with a flower in team colour let into it.
  s.add(cyl(0.96, 1.0, 0.1, 32, ELF.stone, { y: y + 0.05, z: cz }), cyl(0.82, 0.84, 0.08, 32, ELF.cream, { y: y + 0.13, z: cz }));
  for (let i = 0; i < 8; i++) s.add(leaf(0.62, 0.46, tc.main, { shape: 'petal', thick: 0.04, pitch: 0, curl: 0, cup: 0, rib: tc.light, nu: 6 }).translate(0, 0, 0.14).rotateY((i / 8) * TURN).translate(0, y + 0.18, cz));
  s.add(cyl(0.17, 0.18, 0.06, 16, ELF.silver, { y: y + 0.2, z: cz }), ...[0, 1, 2].map((i) => sphere(0.03, ELF.pale, { x: sin(i * 2.1) * 0.08, y: y + 0.24, z: cz + cos(i * 2.1) * 0.08 }, 7, 5)));
  for (let i = 0; i < 3; i++) s.add(rbox(0.9 - i * 0.1, 0.05, 0.2, i % 2 ? ELF.stone : ELF.stoneDark, { y: y + 0.03 + i * 0.012, z: 1.4 - i * 0.18 }, 0.02));
  // The ring, open toward the path; the last two are taller and hold the strings.
  const HARP = 0.4;
  const ring = [[0.78, 0.86], [-0.78, 0.98], [1.42, 1.2], [-1.42, 1.08], [2.06, 1.36], [-2.06, 1.42], [PI - HARP, 1.92], [HARP - PI, 1.92]];
  ring.forEach(([a, h, tilt = 0.05], i) => {
    const tall = i > 5;
    const [w, d] = [tall ? 0.42 : 0.46 - (i % 3) * 0.04, 0.27];
    const put = (g) => g.rotateX(tall ? 0 : tilt).rotateY(a).translate(sin(a) * 1.27, y, cz + cos(a) * 1.27);
    s.add(put(menhir(w, h, d, i % 3 === 1 ? ELF.stoneDark : ELF.stone, i * 7 + 1)));
    s.add(put(merge([sphere(0.13, i % 2 ? ELF.moss : ELF.leaf, { x: -w * 0.1, y: h - 0.02, sy: 0.4, sx: 1.25 }, 9, 6), sphere(0.1, ELF.moss, { x: w * 0.42, y: 0.05, z: d * 0.4, sy: 0.6 }, 8, 5)])));
    for (const back of [0, 1]) {
      const carve = (r, up, turns) => put(swirl(r, turns, back ? SONG_PALE : SONG, 0.019).translate(0, up, d * 0.46).rotateY(back * PI));
      glow.push(carve(0.13, h * 0.66, 1.7));
      if (h > 1) glow.push(carve(0.085, h * 0.34, -1.4));
    }
    if (i === 0 || i === 1) s.add(put(blossom(w * 0.3, h * 0.08 + 0.05, d * 0.7, 0.075, ELF.pink)));
    if (i === 4 || i === 5) s.add(put(leafBanner(0, h * 0.98, d * 0.5, 0.36, 0.78, tc).rotateY(PI)));
    if (i === 2 || i === 3) s.add(put(leafBanner(0, h * 0.98, d * 0.5, 0.34, 0.7, tc)));
  });
  // A bent bough across the tall pair, and strings down to a sill.
  const span = sin(HARP) * 1.27;
  const back = cz - cos(HARP) * 1.27;
  const neck = (k) => [(k * 2 - 1) * (span + 0.3), y + 1.98 + sin(k * PI) * 0.1 + k * 0.42 - (k < 0.5 ? 0 : (k - 0.5) * 0.3), back];
  s.add(limb([0, 0.25, 0.5, 0.75, 1].map(neck), 0.11, 0.07, ELF.woodLight, { segs: 9, steps: 10 }), limb([neck(1), [neck(1)[0] + 0.14, neck(1)[1] + 0.12, back], [neck(1)[0] + 0.08, neck(1)[1] + 0.27, back], [neck(1)[0] - 0.05, neck(1)[1] + 0.22, back]], 0.07, 0.035, ELF.woodLight, { segs: 7 }));
  s.add(rbox(span * 2 + 0.1, 0.12, 0.16, ELF.wood, { y: y + 0.1, z: back }, 0.03));
  for (let i = 0; i < 7; i++) {
    const x = (i / 6 - 0.5) * (span * 2 - 0.42);
    const up = neck((x / (span + 0.3) + 1) / 2)[1];
    glow.push(cyl(0.011, 0.011, up - y - 0.1, 4, i % 2 ? SONG_PALE : ELF.pale, { x, y: (up + y + 0.1) / 2, z: back }));
    s.add(sphere(0.028, ELF.silver, { x, y: up, z: back + 0.09 }, 6, 5));
  }
  for (const [x, z, c] of [[4.4, 13.6, ELF.pink], [9.6, 13.7, ELF.cream], [1, 9.4, ELF.violet], [13.2, 9.6, ELF.pink], [0.8, 0.8, ELF.cream], [13.4, 0.9, ELF.violet]]) s.add(sphere(0.12, ELF.moss, { x: s.at(x), y: y + 0.03, z: s.at(z), sy: 0.8 }, 8, 5), blossom(s.at(x), y + 0.12, s.at(z), 0.09, c));
  pennon(s, 1.2, 13.4, y, 1.2, tc, 1.25);
  pennon(s, 12.2, 13.4, y, 1.2, tc, 1.25);
  // What they sing goes round over the stage.
  const note = (a, r, up, k, color) => merge([sphere(0.06 * k, color, { sx: 1.25, rz: 0.4 }, 9, 6), cyl(0.012 * k, 0.012 * k, 0.24 * k, 5, color, { x: 0.062 * k, y: 0.12 * k }), rbox(0.1 * k, 0.035 * k, 0.02 * k, color, { x: 0.1 * k, y: 0.22 * k, rz: -0.5 }, 0.005)]).translate(sin(a) * r, up, cos(a) * r);
  const song = merge([note(0.4, 0.45, 0, 1.15, SONG), note(2.4, 0.55, 0.28, 1, SONG_PALE), note(4.5, 0.4, 0.5, 1.1, ELF.pale)]);
  return {
    ...s.done(2.6),
    movers: [
      lights(glow),
      {
        geometry: song,
        at: [0, y + 0.75, cz],
        glow: true,
        move: (mesh, clock, b) => {
          mesh.userData.floor ??= mesh.position.y;
          mesh.position.y = mesh.userData.floor + sin(clock * 1.3 + b.id) * 0.09;
          mesh.rotation.y = sin(clock * 0.45 + b.id) * 0.7;
        },
      },
    ],
    halos: [{ at: [0, y + 0.5, cz], size: 1.5, color: [0.25, 0.9, 0.6, 0.12] }, { at: [0, y + 1.2, back + 0.1], size: 1.3, color: [0.7, 0.9, 0.6, 0.14] }],
  };
}

// ---- the Reed Pump --------------------------------------------------------------------------------------

/** Giant reeds, hollow and cut off straight: `list` holds [x, z, r, height above the deck]. */
function reeds(list, down) {
  const geos = [];
  list.forEach(([x, z, r, h], i) => {
    const color = ['#a9b154', '#c4b65e', '#8fa24a'][i % 3];
    geos.push(cyl(r, r, h + down, 12, color, { x, y: (h - down) / 2, z }), cyl(r * 0.72, r * 0.72, 0.012, 10, '#3a3a1c', { x, y: h + 0.002, z }));
    for (let k = h - 0.34 - (i % 2) * 0.1; k > 0.1; k -= 0.46) geos.push(cyl(r * 1.1, r * 1.1, 0.045, 12, '#7d8a3c', { x, y: k, z }));
  });
  return merge(geos);
}

function oilplatform(tc) {
  const s = new Site(3);
  const glow = [];
  const lamp = lamps(s, glow);
  const y = quay(s, [ELF.woodLight, '#c6a468', ELF.wood], ELF.woodDark, 1);
  const [rx, rz] = [s.at(5.6), s.at(5.4)];
  // A woven collar where the reeds go through, and a frame that keeps them upright.
  s.add(cyl(0.64, 0.7, 0.2, 20, ELF.woodDark, { x: rx, y: y + 0.1, z: rz }), torus(0.66, 0.05, ELF.woodLight, { x: rx, y: y + 0.2, z: rz, rx: PI / 2 }), torus(0.7, 0.045, ELF.woodLight, { x: rx, y: y + 0.07, z: rz, rx: PI / 2 }));
  const hold = y + 1.12;
  for (let i = 0; i < 5; i++) s.add(around((i / 5) * TURN + 0.63, rx, rz, limb([[0, y, 0.82], [0, y + 0.6, 0.72], [0, hold, 0.57]], 0.05, 0.04, ELF.wood, { segs: 7, steps: 5 })));
  s.add(torus(0.57, 0.07, tc.main, { x: rx, y: hold, z: rz, rx: PI / 2 }), torus(0.6, 0.035, tc.light, { x: rx, y: hold - 0.09, z: rz, rx: PI / 2 }));
  for (let i = 0; i < 9; i++) s.add(leaf(0.44, 0.33, tc.main, { shape: 'petal', pitch: -0.2, curl: -0.7, rib: tc.light, nu: 5 }).translate(0, 0, 0.55).rotateY((i / 9) * TURN).translate(rx, hold + 0.02, rz));
  // The spout and the jars, those that are full under a leaf.
  s.add(limb([[rx + 0.45, y + 0.42, rz + 0.3], [rx + 0.85, y + 0.62, rz + 0.62], [rx + 1.18, y + 0.5, rz + 0.86]], 0.06, 0.045, '#a9b154', { segs: 8 }));
  s.add(jar(rx + 1.2, y, rz + 0.95, 1.15, tc.light));
  const [ax, az] = [s.at(3.6), s.at(11.2)];
  s.add(...[[-0.42, -0.26, 0.86], [0.42, -0.26, 0.86], [-0.42, 0.28, 0.66], [0.42, 0.28, 0.66]].map(([dx, dz, h]) => cyl(0.028, 0.034, h, 7, ELF.woodDark, { x: ax + dx, y: y + h / 2, z: az + dz })));
  for (const [dx, dz, k] of [[-0.24, -0.02, 1], [0.06, 0.06, 1.05], [0.32, -0.08, 0.9]]) s.add(jar(ax + dx, y, az + dz, k));
  const bend = { thick: 0.04, pitch: 0.1, curl: -0.3, cup: -0.3 };
  const over = (g) => g.rotateY(PI / 2).rotateX(0.32).translate(ax - 0.74, y + 0.84, az);
  s.add(over(leaf(1.5, 0.96, tc.main, { ...bend, nu: 8 })));
  s.add(over(veins(1.5, 0.96, tc.light, bend, 4)));
  // Jars waiting to be filled, a coil of rope, a lantern for the barges.
  for (const [x, z, k] of [[11.6, 3, 1.1], [12.3, 4.6, 0.95], [11.2, 4.4, 1]]) s.add(jar(s.at(x), y, s.at(z), k));
  s.add(torus(0.13, 0.036, ELF.cream, { x: s.at(8.4), y: y + 0.035, z: s.at(12), rx: PI / 2 }), torus(0.1, 0.034, ELF.cream, { x: s.at(8.4), y: y + 0.09, z: s.at(12), rx: PI / 2 }));
  s.add(limb([[s.at(12.4), y, s.at(12.4)], [s.at(12.5), y + 0.8, s.at(12.4)], [s.at(12), y + 1.1, s.at(12.4)], [s.at(11.4), y + 1.02, s.at(12.4)]], 0.045, 0.024, ELF.woodDark, { segs: 7 }));
  lamp(lantern(s.at(11.4), y + 1.02, s.at(12.4), 1.5, 0.06));
  pennon(s, 12.8, 1.6, y, 1.35, tc, 1.35);
  // Four reeds go down while three come up.
  const pump = (list, phase) => ({
    geometry: reeds(list, 0.5),
    at: [rx, y, rz],
    move: (mesh, clock, b) => {
      mesh.userData.floor ??= mesh.position.y;
      mesh.position.y = mesh.userData.floor + (b.constructing ? 0 : sin(clock * 1.5 + b.id + phase) * 0.2);
    },
  });
  return { ...s.done(2.75), movers: [lights(glow), pump([[0, 0, 0.17, 2.3], [0.34, 0.1, 0.13, 1.75], [-0.16, 0.32, 0.13, 1.6], [-0.2, -0.3, 0.14, 1.95]], 0), pump([[-0.35, 0.02, 0.14, 1.85], [0.17, 0.35, 0.12, 1.55], [0.18, -0.32, 0.15, 2.1]], PI)] };
}

export const outskirts = { shipyard, foundry, roost, sanctum, oilplatform };
