// The buildings of the sea: both shipyards, both oil rigs and the Tidebell.
//
// A yard may stand on any mix of land and water, so everything rests on a deck
// whose piles go down as far as they need to. y = 0 is the higher of the ground
// and the water, as for every building.

import { box, cyl, cone, ico, dodeca, torus, polys, mix } from './geo.js';
import { SWATCH as C } from './palette.js';
import { GLOW, PT, TAU, addSway, archAt, bannerAt, chimneyAt, flagAt, frustum, gableRoof, hipRoof, timberWalls, windowAt } from './building-kit.js';
import { BONE, BONE_DARK, HIDE, LOG, LOG_DARK, LOG_PALE, ROPE, bend, brazier, hides, horn, log, logPile, longTent, place, sheet, skull, tentRoof, warBanner } from './orc-buildings.js';

export const DECK = PT + 0.06; // top of the planking
const TAR = '#241d1c';
const BRONZE = '#69b89c';
const BRONZE_DARK = '#44806f';
const RUNE = '#4fe3cf';
const REED = '#3f6b3c';

/** A square-sawn beam from a to b. */
function beam(list, a, b, r, color) {
  log(list, a, b, r, r, color, { segs: 4 });
}

/** Planks on piles, x0..x1 by z0..z1, with a gap where hole(x, z) says so. */
export function deck(p, x0, x1, z0, z1, o = {}) {
  const { top = DECK, color = C.woodLight, pile = C.woodDark, round = false } = o;
  const w = 0.17;
  let k = 0;
  for (let x = x0 + w / 2; x < x1; x += w, k++) {
    const a = z0 + p.rnd() * 0.05;
    const b = z1 - p.rnd() * 0.05;
    const shade = (p.rnd() - 0.5) * 0.2;
    if (round) p.body.push(cyl(w * 0.52, w * 0.52, b - a, 6, color, { x, y: top - w * 0.42, z: (a + b) / 2, rx: Math.PI / 2, shade }));
    else p.body.push(box(w - 0.018, 0.05, b - a, color, { x, y: top - 0.025, z: (a + b) / 2, shade }));
  }
  for (const z of [z0 + 0.1, (z0 + z1) / 2, z1 - 0.1]) p.body.push(box(x1 - x0 - 0.04, 0.1, 0.09, pile, { x: (x0 + x1) / 2, y: top - 0.1, z }));
  p.body.push(box(0.09, 0.1, z1 - z0 - 0.06, pile, { x: x0 + 0.05, y: top - 0.1, z: (z0 + z1) / 2 }), box(0.09, 0.1, z1 - z0 - 0.06, pile, { x: x1 - 0.05, y: top - 0.1, z: (z0 + z1) / 2 }));
  const nx = Math.max(1, Math.round((x1 - x0) / 0.85));
  const nz = Math.max(1, Math.round((z1 - z0) / 0.85));
  for (let i = 0; i <= nx; i++) {
    for (let j = 0; j <= nz; j++) {
      if (i > 0 && i < nx && j > 0 && j < nz) continue;
      const x = x0 + 0.05 + ((x1 - x0 - 0.1) * i) / nx;
      const z = z0 + 0.05 + ((z1 - z0 - 0.1) * j) / nz;
      const up = o.posts === false ? -0.02 : 0.06 + p.rnd() * 0.1;
      p.body.push(cyl(0.062, 0.068, 1.05 + top + up, 7, pile, { x, y: (top + up - 1.05) / 2, z }), cyl(0.066, 0.066, 0.02, 7, mix(pile, C.woodLight, 0.7), { x, y: top + up, z }));
      // A collar of weed and wet wood where the water stands.
      p.body.push(cyl(0.072, 0.074, 0.12, 7, mix(REED, pile, 0.4), { x, y: -0.02, z }));
    }
  }
}

function barrel(p, x, z, y, r = 0.1, h = 0.22, color = C.wood) {
  p.body.push(cyl(r * 0.86, r * 0.86, h, 8, color, { x, y: y + h / 2, z }), cyl(r, r, h * 0.5, 8, mix(color, C.woodLight, 0.2), { x, y: y + h / 2, z }));
  for (const f of [0.2, 0.8]) p.body.push(cyl(r * 0.96, r * 0.96, h * 0.09, 8, C.ironDark, { x, y: y + h * f, z }));
}

function lampPost(p, x, z, y, h) {
  p.body.push(cyl(0.022, 0.028, h, 5, C.woodDark, { x, y: y + h / 2, z }), box(0.16, 0.022, 0.022, C.woodDark, { x: x + 0.06, y: y + h - 0.03, z }));
  p.body.push(cone(0.055, 0.05, 6, C.ironDark, { x: x + 0.12, y: y + h - 0.05, z }));
  p.glow.push(cyl(0.032, 0.038, 0.07, 6, GLOW.lantern, { x: x + 0.12, y: y + h - 0.115, z }));
  p.fx.lanterns.push([x + 0.12, y + h - 0.11, z]);
}

function coil(p, x, z, y, r = 0.1) {
  for (let i = 0; i < 2; i++) p.body.push(torus(r - i * 0.02, 0.022, 4, 10, ROPE, { x, y: y + 0.02 + i * 0.035, z, rx: Math.PI / 2 }));
}

/** The bare skeleton of a ship on its cradle, bow toward +z. rib(i) returns the material list and radius. */
function hullFrame(p, o) {
  const { x, z, y, len, wide, high, color, plank, ribs = 7, planked = 0.5, r = 0.028, bone = false } = o;
  const at = (f, a) => {
    // f runs from stern to bow; a from the keel (0) to the rail (1).
    const w = wide * Math.sin(Math.PI * (0.16 + f * 0.8)) ** 0.65;
    const rise = 0.1 * (2 * f - 1) ** 2 + (f > 0.8 ? (f - 0.8) * 0.9 : 0);
    return [w * Math.sin(a * 1.45) ** 0.8, y + rise + high * (1 - Math.cos(a * 1.5)) * 1.05, z + (f - 0.5) * len];
  };
  const keel = [];
  for (let i = 0; i <= 8; i++) {
    const [, ky, kz] = at(i / 8, 0);
    keel.push([x, ky, kz]);
  }
  const stem = at(1, 1);
  keel.push([x, stem[1] + 0.12, z + len / 2 + 0.1]);
  horn(p.body, keel, r * 1.5, r * 1.2, { segs: 5, color, base: color, alongZ: true });
  for (let i = 0; i < ribs; i++) {
    const f = 0.04 + (i / (ribs - 1)) * 0.88;
    for (const s of [1, -1]) {
      const pts = [];
      for (let j = 0; j <= 5; j++) {
        const q = at(f, (j / 5) * (bone ? 1.12 : 1));
        pts.push([x + s * q[0], q[1], q[2]]);
      }
      horn(p.body, pts, r * (bone ? 1.35 : 1), bone ? 0.008 : r * 0.9, { segs: 5, color, base: bone ? BONE_DARK : color });
    }
  }
  // Planking up to where the work has got, further along on the far side.
  for (const s of [1, -1]) {
    const upTo = s < 0 ? planked + 0.22 : planked;
    const rows = 5;
    for (let j = 0; j < rows; j++) {
      const a0 = 0.12 + (j / rows) * 0.88;
      const a1 = a0 + 0.88 / rows;
      if (a0 > upTo) break;
      const row0 = [];
      const row1 = [];
      const n = 8 - (a1 > upTo ? 3 : 0);
      for (let i = 0; i <= n; i++) {
        const f = 0.02 + (i / 8) * 0.93;
        const q0 = at(f, a0);
        const q1 = at(f, a1 - 0.015);
        row0.push([x + s * (q0[0] + r), q0[1], q0[2]]);
        row1.push([x + s * (q1[0] + r), q1[1], q1[2]]);
      }
      const c = plank(j);
      const quads = [];
      for (let i = 0; i < n; i++) quads.push([c, row0[i], row0[i + 1], row1[i + 1], row1[i]]);
      p.body.push(polys(quads, true));
    }
  }
}

// ---- shipyard ----------------------------------------------------------------------

function buildShipyard(p) {
  const { tc } = p;
  deck(p, -1.4, 1.4, -1.4, 1.36);
  const y = DECK;
  // Boathouse along the back with a big team-coloured roof.
  const [x0, x1, z0, z1] = [-1.28, 0.42, -1.28, -0.22];
  timberWalls(p, x0, x1, z0, z1, y, 1.0, { fill: C.plaster, mid: 0.64 });
  gableRoof(p, { x: (x0 + x1) / 2, y: 0.97, z: (z0 + z1) / 2, w: x1 - x0 + 0.24, d: z1 - z0 + 0.3, h: 0.66, color: tc.main, end: C.plaster, rows: 5 });
  // Wide doors, open on a warm workshop.
  p.body.push(box(0.8, 0.62, 0.05, C.woodDark, { x: -0.62, y: y + 0.31, z: z1 + 0.012 }));
  p.glow.push(box(0.68, 0.52, 0.03, '#c98a3c', { x: -0.62, y: y + 0.28, z: z1 + 0.03 }));
  for (const s of [-1, 1]) p.body.push(box(0.34, 0.58, 0.03, C.wood, { x: -0.62 + s * 0.54, y: y + 0.3, z: z1 + 0.09, ry: -s * 0.5 }));
  windowAt(p, 'S', 0.14, 0.66, z1, 0.17, 0.2);
  windowAt(p, 'E', x1, 0.66, -0.75, 0.17, 0.2);
  windowAt(p, 'W', x0, 0.66, -0.75, 0.17, 0.2);
  // The guild's anchor on the gable.
  p.body.push(cyl(0.17, 0.17, 0.05, 12, tc.main, { x: x1 + 0.03, y: 1.2, z: -0.75, rz: Math.PI / 2 }));
  chimneyAt(p, -1.0, -1.05, 1.1, 1.92, 0.2, 0.2);
  // On the slip: a new hull half planked.
  const sx = 0.92;
  for (const z of [-0.95, -0.35, 0.25, 0.85]) {
    p.body.push(box(0.8, 0.07, 0.09, C.woodDark, { x: sx, y: y + 0.035, z }));
    for (const s of [-1, 1]) beam(p.body, [sx + s * 0.38, y + 0.04, z], [sx + s * 0.2, y + 0.34, z], 0.028, C.wood);
  }
  hullFrame(p, { x: sx, z: -0.02, y: y + 0.12, len: 2.25, wide: 0.33, high: 0.42, color: mix(C.woodLight, '#f0d9ac', 0.45), plank: (j) => (j === 3 ? tc.main : j % 2 ? mix(C.woodLight, '#f0d9ac', 0.25) : C.woodLight), planked: 0.42 });
  // A treadle crane reaching over the hull with a beam on its hook.
  const [cx, cz] = [0.42, 0.32];
  p.body.push(cyl(0.16, 0.18, 0.12, 8, C.stoneDark, { x: cx, y: y + 0.06, z: cz }));
  beam(p.body, [cx, y, cz], [cx, 1.72, cz], 0.055, C.wood);
  beam(p.body, [cx - 0.35, 1.36, cz + 0.12], [cx + 0.72, 1.86, cz - 0.24], 0.045, C.woodLight);
  beam(p.body, [cx, 1.05, cz], [cx + 0.42, 1.68, cz - 0.13], 0.03, C.wood);
  p.body.push(box(0.2, 0.2, 0.2, C.stoneDark, { x: cx - 0.35, y: 1.26, z: cz + 0.12 }));
  p.body.push(cyl(0.008, 0.008, 0.56, 4, ROPE, { x: cx + 0.7, y: 1.55, z: cz - 0.235 }), box(0.07, 0.07, 0.62, C.woodLight, { x: cx + 0.7, y: 1.25, z: cz - 0.235, ry: 0.4 }));
  p.body.push(cyl(0.06, 0.06, 0.05, 8, C.ironDark, { x: cx + 0.7, y: 1.83, z: cz - 0.235, rx: Math.PI / 2 }));
  // Timber, casks, rope and an anchor along the quay.
  for (let i = 0; i < 5; i++) p.body.push(box(0.92 - (i % 2) * 0.1, 0.06, 0.11, C.woodLight, { x: -0.78, y: y + 0.03 + Math.floor(i / 3) * 0.062, z: 0.42 + (i % 3) * 0.13 + (i > 2 ? 0.06 : 0), shade: (p.rnd() - 0.5) * 0.2 }));
  barrel(p, -1.16, 0.98, y);
  barrel(p, -0.94, 1.08, y);
  barrel(p, -1.06, 1.03, y + 0.22, 0.09, 0.2);
  coil(p, -0.55, 1.06, y);
  p.metal.push(box(0.035, 0.42, 0.035, C.iron, { x: -0.1, y: y + 0.24, z: 1.12, rx: -0.25 }), box(0.2, 0.035, 0.035, C.woodDark, { x: -0.1, y: y + 0.41, z: 1.08, rx: -0.25 }), torus(0.13, 0.022, 4, 8, C.iron, { x: -0.1, y: y + 0.17, z: 1.14, rz: Math.PI, rx: 0.25 }, Math.PI), torus(0.035, 0.012, 4, 8, C.iron, { x: -0.1, y: y + 0.48, z: 1.06 }));
  lampPost(p, 0.36, 1.2, y, 0.62);
  lampPost(p, -1.32, 0.2, y, 0.62);
  // A new sail airs on a line.
  for (const x of [-0.42, 0.24]) p.body.push(cyl(0.02, 0.026, 0.95, 5, C.woodDark, { x, y: y + 0.47, z: 0.06 }));
  bannerAt(p, 'S', -0.09, y + 0.9, 0.02, 0.5, 0.5, tc, { point: false, emblem: '#f3ead2', amp: 0.07 });
  flagAt(p, 0.42, 2.12, -0.75, 0.42, 0.24, tc.main, { stripe: tc.light });
  p.body.push(cyl(0.016, 0.02, 0.6, 5, C.woodDark, { x: 0.42, y: 1.84, z: -0.75 }));
  p.fx.fires.push([-0.7, 1.4, -0.6], [0.0, 1.35, -0.8], [0.92, 0.6, 0.2]);
  p.core = { x0, x1, z0, z1, top: 0.98 };
}

function buildKeelYard(p) {
  const { tc } = p;
  deck(p, -1.4, 1.4, -1.38, 1.36, { color: LOG, pile: LOG_DARK, round: true });
  const y = DECK;
  // A long hide shed over the workbenches.
  longTent(p, { x: -0.62, z: -0.72, y: y + 0.42, w: 1.62, d: 1.24, h: 0.92, lift: 0.26, n: 5, rows: 4, rag: 0.1, color: hides(tc, [1, 3]), poles: 0.34 });
  for (const x of [-1.32, -0.62, 0.1]) for (const z of [-1.24, -0.16]) log(p.body, [x, y - 0.05, z], [x, y + 0.5, z], 0.05, 0.045, LOG_PALE);
  p.body.push(box(1.3, 0.34, 0.8, '#1a110a', { x: -0.62, y: y + 0.17, z: -0.74 }));
  p.glow.push(box(0.34, 0.2, 0.03, GLOW.forge, { x: -0.5, y: y + 0.16, z: -0.33 }));
  // On the slip lies the keel of a raider, ribbed with the bones of something large.
  const sx = 0.86;
  for (const z of [-0.95, -0.3, 0.35, 0.95]) log(p.body, [sx - 0.46, y + 0.05, z], [sx + 0.46, y + 0.05, z], 0.055, 0.055, LOG_PALE, { cut: true });
  hullFrame(p, { x: sx, z: 0.0, y: y + 0.14, len: 2.3, wide: 0.36, high: 0.5, color: BONE, plank: (j) => (j === 2 ? tc.main : j % 2 ? LOG : LOG_DARK), planked: 0.34, ribs: 8, r: 0.032, bone: true });
  // Its figurehead is already up.
  log(p.body, [sx, y + 0.5, 1.12], [sx, 1.1, 1.32], 0.06, 0.05, LOG);
  skull(p, sx, 1.22, 1.32, 0.34, { rx: -0.15 });
  // A crane of two great tusks.
  for (const s of [-1, 1]) horn(p.body, bend([0.2 + s * 0.24, y - 0.05, 0.32], [0.1 + s * 0.2, 1.3, 0.2], [0.72, 1.86, 0.08], 7), 0.085, 0.03, { segs: 6 });
  p.body.push(cyl(0.1, 0.1, 0.12, 8, ROPE, { x: 0.68, y: 1.8, z: 0.09, rz: 0.6 }), cyl(0.01, 0.01, 0.52, 4, ROPE, { x: 0.76, y: 1.56, z: 0.08 }));
  log(p.body, [0.5, 1.28, -0.1], [1.02, 1.3, 0.26], 0.05, 0.05, LOG_PALE, { cut: true });
  logPile(p, -0.86, 0.62, 3, 0.95, 0.085);
  // Shields and tar for the next crew.
  for (let i = 0; i < 3; i++) p.body.push(cyl(0.16, 0.16, 0.035, 9, i % 2 ? HIDE : tc.main, { x: -1.24 + i * 0.27, y: y + 0.15, z: 1.12, rx: Math.PI / 2 - 0.35 }), ico(0.045, 0, C.iron, { x: -1.24 + i * 0.27, y: y + 0.17, z: 1.15 }));
  p.body.push(cyl(0.17, 0.12, 0.2, 9, C.ironDark, { x: -0.18, y: y + 0.14, z: 1.02 }), cyl(0.145, 0.145, 0.02, 9, '#15101a', { x: -0.18, y: y + 0.235, z: 1.02 }));
  p.glow.push(cone(0.09, 0.1, 5, GLOW.forge, { x: -0.18, y: y + 0.03, z: 1.13 }));
  brazier(p, 0.26, 1.16, 0.3, 0.85);
  warBanner(p, -1.26, 0.16, 1.5, 0.4, 0.72);
  p.fx.fires.push([-0.7, 1.35, -0.6], [-0.1, 1.2, -0.7], [0.86, 0.6, 0.2]);
  p.core = { x0: -1.34, x1: 0.12, z0: -1.26, z1: -0.14, top: 0.95 };
}

// ---- oil rigs --------------------------------------------------------------------------

/** A tapering lattice tower on four legs. */
function derrick(p, x, z, y0, y1, r0, r1, bays, wood, brace) {
  const corner = (sx, sz, y) => {
    const r = r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
    return [x + sx * r, y, z + sz * r];
  };
  const quad = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  for (const [sx, sz] of quad) beam(p.body, corner(sx, sz, y0), corner(sx, sz, y1), 0.045, wood);
  for (let i = 0; i <= bays; i++) {
    const ya = y0 + ((y1 - y0) * i) / bays;
    const yb = y0 + ((y1 - y0) * (i + 1)) / bays;
    for (let j = 0; j < 4; j++) {
      const a = quad[j];
      const b = quad[(j + 1) % 4];
      if (i > 0) beam(p.body, corner(...a, ya), corner(...b, ya), 0.028, brace);
      if (i < bays) beam(p.body, corner(...((i + j) % 2 ? a : b), ya), corner(...((i + j) % 2 ? b : a), yb), 0.02, brace);
    }
  }
}

function buildOilPlatform(p) {
  const { tc } = p;
  const y = 0.42;
  deck(p, -1.34, 1.34, -1.3, 1.3, { top: y });
  // Rails around the edge, open at the front for the tankers.
  for (const [ax, az, bx, bz] of [[-1.28, 1.22, -1.28, -1.24], [1.28, -1.24, 1.28, 1.22], [-1.28, -1.24, 1.28, -1.24]]) {
    beam(p.body, [ax, y + 0.26, az], [bx, y + 0.26, bz], 0.02, C.wood);
    for (let i = 0; i <= 4; i++) p.body.push(box(0.035, 0.28, 0.035, C.woodDark, { x: ax + ((bx - ax) * i) / 4, y: y + 0.14, z: az + ((bz - az) * i) / 4 }));
  }
  // The derrick, with the crown wheel and the walking rod.
  const [dx, dz] = [-0.32, -0.28];
  derrick(p, dx, dz, y, 2.55, 0.56, 0.16, 4, mix(C.wood, C.woodLight, 0.4), C.woodDark);
  p.body.push(box(0.46, 0.07, 0.46, C.woodDark, { x: dx, y: 2.57, z: dz }), box(0.5, 0.03, 0.5, tc.main, { x: dx, y: 2.62, z: dz }));
  p.metal.push(cyl(0.14, 0.14, 0.05, 12, C.iron, { x: dx, y: 2.78, z: dz, rx: Math.PI / 2 }), cyl(0.05, 0.05, 0.1, 8, C.ironDark, { x: dx, y: 2.78, z: dz, rx: Math.PI / 2 }));
  for (const s of [-1, 1]) beam(p.body, [dx, 2.6, dz + s * 0.07], [dx, 2.84, dz + s * 0.07], 0.022, C.woodDark);
  p.spinAt = [dx, 1.35, dz];
  p.stroke = 0.14;
  p.spin.push(cyl(0.03, 0.03, 2.1, 6, C.iron, {}), cyl(0.09, 0.09, 0.16, 8, C.ironDark, { y: -0.35 }), box(0.34, 0.05, 0.07, tc.main, { y: -0.2 }));
  p.metal.push(cyl(0.16, 0.2, 0.2, 9, C.ironDark, { x: dx, y: y + 0.1, z: dz }), cyl(0.21, 0.21, 0.035, 9, C.iron, { x: dx, y: y + 0.16, z: dz }));
  // Engine house: tin chimney, team roof, a lit window.
  timberWalls(p, 0.36, 1.12, -1.1, -0.32, y, y + 0.58, { fill: C.plaster });
  hipRoof(p, { x: 0.74, y: y + 0.56, z: -0.71, w: 0.98, d: 1.0, h: 0.44, color: tc.main });
  windowAt(p, 'S', 0.92, y + 0.33, -0.32, 0.16, 0.18);
  p.body.push(archAt('S', 0.6, -0.32, 0.02, 0.22, 0.4, 0.04, C.woodDark, y));
  p.metal.push(cyl(0.085, 0.095, 0.9, 9, C.ironDark, { x: 1.0, y: y + 0.98, z: -0.98 }), cyl(0.115, 0.095, 0.07, 9, C.iron, { x: 1.0, y: y + 1.44, z: -0.98 }));
  p.fx.chimneys.push([1.0, y + 1.5, -0.98, 1]);
  // Two riveted tanks and the pipes that feed them.
  for (const [x, z, r] of [[0.92, 0.32, 0.3], [0.86, 0.92, 0.24]]) {
    p.metal.push(cyl(r, r, 0.46, 12, mix(C.iron, '#ffffff', 0.1), { x, y: y + 0.23, z }), cyl(r + 0.015, r + 0.015, 0.03, 12, C.ironDark, { x, y: y + 0.12, z }), cyl(r + 0.015, r + 0.015, 0.03, 12, C.ironDark, { x, y: y + 0.38, z }), cone(r + 0.02, 0.1, 12, C.iron, { x, y: y + 0.51, z }));
    p.body.push(cyl(r + 0.008, r + 0.008, 0.11, 12, tc.main, { x, y: y + 0.25, z }));
  }
  p.metal.push(cyl(0.035, 0.035, 0.78, 6, C.ironDark, { x: 0.3, y: y + 0.09, z: 0.1, rz: Math.PI / 2, ry: -0.5 }), cyl(0.035, 0.035, 0.4, 6, C.ironDark, { x: 0.9, y: y + 0.09, z: 0.66, rx: Math.PI / 2 }));
  // Loading arm over the landing stage, casks waiting underneath.
  beam(p.body, [-0.9, y, 0.72], [-0.9, y + 0.86, 0.72], 0.04, C.wood);
  beam(p.body, [-0.9, y + 0.82, 0.66], [-0.6, y + 0.9, 1.52], 0.032, C.woodLight);
  p.body.push(cyl(0.022, 0.03, 0.42, 6, TAR, { x: -0.61, y: y + 0.68, z: 1.5 }));
  for (const [x, z, k] of [[-0.42, 0.98, 0], [-0.18, 1.06, 0], [-0.3, 1.02, 0.22], [0.08, 0.98, 0]]) barrel(p, x, z, y + k, 0.11, 0.22, '#4a3b30');
  p.body.push(box(0.5, 0.05, 0.2, C.woodDark, { x: -0.7, y: 0.1, z: 1.42 }), box(0.5, 0.05, 0.2, C.woodDark, { x: -0.7, y: 0.26, z: 1.36 }));
  lampPost(p, 0.42, 1.2, y, 0.6);
  p.body.push(cyl(0.016, 0.02, 0.45, 5, C.woodDark, { x: dx + 0.18, y: 2.84, z: dz - 0.18 }));
  flagAt(p, dx + 0.18, 3.06, dz - 0.18, 0.46, 0.24, tc.main, { stripe: tc.light });
  p.fx.fires.push([0.74, y + 0.95, -0.6], [dx, 1.5, dz + 0.3], [0.9, y + 0.6, 0.5]);
  p.core = { x0: -0.92, x1: 1.14, z0: -1.12, z1: 0.3, top: y + 0.58 };
}

function buildTarRig(p) {
  const { tc } = p;
  const y = 0.4;
  deck(p, -1.32, 1.32, -1.3, 1.3, { top: y, color: LOG, pile: LOG_DARK, round: true });
  // Tusks of some sea beast lean together over the well.
  const [dx, dz] = [-0.2, -0.3];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.65;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    horn(p.body, bend([dx + s * 0.86, y - 0.05, dz + c * 0.86], [dx + s * 0.92, 1.75, dz + c * 0.92], [dx + s * 0.05, 2.5, dz + c * 0.05], 8), 0.12, 0.035, { segs: 6 });
  }
  for (const [ry, r] of [[0.95, 0.83], [1.6, 0.62], [2.05, 0.38]]) {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.65;
      const b = a + TAU / 4;
      log(p.body, [dx + Math.sin(a) * r, ry, dz + Math.cos(a) * r], [dx + Math.sin(b) * r, ry + 0.02, dz + Math.cos(b) * r], 0.03, 0.03, i % 2 ? LOG_PALE : LOG, { segs: 5 });
    }
  }
  p.body.push(cyl(0.17, 0.2, 0.18, 8, ROPE, { x: dx, y: 2.42, z: dz }));
  skull(p, dx, 2.66, dz + 0.04, 0.4, { rx: -0.35 });
  // A bone drill rises and falls into the tar.
  p.spinAt = [dx, 1.32, dz];
  p.stroke = 0.16;
  p.spin.push(cyl(0.045, 0.035, 1.9, 6, BONE, {}), cyl(0.14, 0.1, 0.2, 7, C.ironDark, { y: -0.4 }), cyl(0.09, 0.09, 0.09, 7, tc.main, { y: 0.1 }));
  p.body.push(cyl(0.34, 0.4, 0.18, 10, C.rockDark, { x: dx, y: y + 0.07, z: dz }), cyl(0.27, 0.27, 0.03, 10, TAR, { x: dx, y: y + 0.15, z: dz }));
  for (let i = 0; i < 8; i++) p.body.push(dodeca(0.075, i % 2 ? C.rock : C.rockDark, { x: dx + Math.sin((i / 8) * TAU) * 0.38, y: y + 0.13, z: dz + Math.cos((i / 8) * TAU) * 0.38, ry: i }));
  // The flare: burning off whatever the orcs have no use for.
  p.body.push(cyl(0.1, 0.13, 1.55, 8, '#4a423d', { x: 1.02, y: y + 0.72, z: -0.92 }), cyl(0.15, 0.1, 0.12, 8, C.ironDark, { x: 1.02, y: y + 1.53, z: -0.92 }));
  for (const h of [0.4, 0.95]) p.body.push(cyl(0.135, 0.14, 0.05, 8, C.ironDark, { x: 1.02, y: y + h, z: -0.92 }));
  p.glow.push(cone(0.13, 0.42, 6, GLOW.flame, { x: 1.02, y: y + 1.78, z: -0.92 }), ico(0.12, 0, GLOW.forge, { x: 1.02, y: y + 1.62, z: -0.92 }));
  p.fx.torches.push([1.02, y + 1.8, -0.92, 2.6]);
  p.fx.chimneys.push([1.02, y + 2.1, -0.92, 1]);
  // A tent for the crew and a cauldron on the boil.
  tentRoof(p, { x: 0.78, z: 0.3, y: y + 0.36, r: 0.56, top: 0.06, h: 0.62, n: 7, rows: 3, color: hides(tc, [2]) });
  p.body.push(cyl(0.4, 0.4, 0.4, 8, '#1a110a', { x: 0.78, y: y + 0.19, z: 0.3 }));
  p.glow.push(box(0.2, 0.22, 0.03, GLOW.forge, { x: 0.72, y: y + 0.14, z: 0.71 }));
  p.body.push(cyl(0.24, 0.16, 0.26, 9, C.ironDark, { x: -0.86, y: y + 0.24, z: 0.82 }), cyl(0.255, 0.255, 0.04, 9, C.iron, { x: -0.86, y: y + 0.36, z: 0.82 }));
  p.glow.push(cyl(0.2, 0.2, 0.02, 9, GLOW.forge, { x: -0.86, y: y + 0.372, z: 0.82 }), cyl(0.1, 0.1, 0.022, 7, GLOW.forgeHot, { x: -0.84, y: y + 0.374, z: 0.84 }));
  p.fx.forge = [-0.86, y + 0.46, 0.8];
  for (const [x, z] of [[-0.3, 0.92], [-0.04, 1.06], [0.24, 0.98]]) {
    p.body.push(cyl(0.1, 0.125, 0.24, 8, LOG_DARK, { x, y: y + 0.12, z }), cyl(0.13, 0.13, 0.03, 8, C.ironDark, { x, y: y + 0.17, z }), cyl(0.085, 0.085, 0.02, 8, TAR, { x, y: y + 0.24, z }));
  }
  for (const [x, z, a] of [[-1.24, 1.2, 0.5], [1.24, 1.2, -0.5], [-1.24, -1.2, 0.5], [1.24, -0.2, -0.5]]) log(p.body, [x, y - 0.1, z], [x - a * 0.5, y + 0.42, z + (z > 0 ? 0.18 : -0.18)], 0.055, 0.045, LOG, { point: 0.16, tip: BONE });
  warBanner(p, -1.12, 0.1, 1.45, 0.38, 0.7);
  p.fx.fires.push([0.78, y + 0.8, 0.4], [dx, 1.4, dz + 0.3], [-0.8, y + 0.6, 0.5]);
  p.core = { x0: -0.95, x1: 0.62, z0: -1.1, z1: 0.42, top: 1.1 };
}

// ---- the Tidebell -------------------------------------------------------------------------

function buildTidebell(p) {
  const { tc } = p;
  const old = '#8d9488';
  const oldDark = '#646c64';
  const oldLight = '#aeb4a4';
  // A foot of rock worn round by the sea.
  const ring = (r, y, k) =>
    Array.from({ length: 17 }, (_, j) => {
      const a = (j / 16) * TAU;
      const rr = r * (0.94 + 0.1 * Math.sin(a * 3 + k) + 0.05 * Math.sin(a * 5 + k * 2));
      return [Math.sin(a) * rr, y, Math.cos(a) * rr];
    });
  p.body.push(sheet([ring(1.46, -0.9, 0), ring(1.42, 0.0, 0), ring(1.32, 0.15, 0.4), ring(1.1, 0.24, 0.8), ring(0, 0.25, 0)], (i, j) => mix(i < 2 ? '#5a6058' : '#767b70', '#3d463f', ((j * 7) % 5) * 0.09)));
  for (let i = 0; i < 16; i++) {
    const a = p.rnd() * TAU;
    const r = 1.12 + p.rnd() * 0.24;
    p.body.push(dodeca(0.07 + p.rnd() * 0.1, i % 3 ? '#6f756b' : '#565d56', { x: Math.sin(a) * r, y: 0.12, z: Math.cos(a) * r, sy: 0.7, ry: i }));
  }
  // Steps up to a door nobody opens.
  for (let i = 0; i < 3; i++) p.body.push(box(0.62 - i * 0.06, 0.08, 0.2, i % 2 ? oldLight : old, { y: 0.18 + i * 0.07, z: 1.2 - i * 0.16 }));
  // The tower: eight-sided, tapering, with courses of worn stone.
  const base = 0.24;
  const top = 1.95;
  const rAt = (y) => 0.86 - ((y - base) / (top - base)) * 0.16;
  p.body.push(cyl(rAt(top), rAt(base), top - base, 8, old, { y: (base + top) / 2, ry: Math.PI / 8 }));
  p.body.push(cyl(0.93, 0.98, 0.14, 8, oldDark, { y: base + 0.06, ry: Math.PI / 8 }));
  let row = 0;
  for (let y = base + 0.18; y < top - 0.12; y += 0.17, row++) {
    for (let f = 0; f < 8; f++) {
      const a = (f / 8) * TAU;
      const apo = rAt(y + 0.08) * Math.cos(Math.PI / 8);
      const half = rAt(y) * Math.sin(Math.PI / 8);
      for (const u of row % 2 ? [-0.5, 0.35] : [-0.15, 0.6]) {
        if (p.rnd() > 0.55) continue;
        const du = u * half;
        p.body.push(box(0.24, 0.13, 0.03, p.rnd() < 0.3 ? mix(old, REED, 0.3) : p.rnd() < 0.5 ? oldLight : oldDark, { x: Math.sin(a) * apo + Math.cos(a) * du, y: y + 0.08, z: Math.cos(a) * apo - Math.sin(a) * du, ry: a, shade: (p.rnd() - 0.5) * 0.14 }));
      }
    }
  }
  // Glowing runes: a band round the tower and signs on the front.
  p.body.push(cyl(rAt(1.42) + 0.035, rAt(1.3) + 0.035, 0.24, 8, oldDark, { y: 1.36, ry: Math.PI / 8 }));
  const signs = [
    [[0, 0, 0.02, 0.15], [0.035, 0.03, 0.07, 0.02]],
    [[-0.03, 0, 0.02, 0.15], [0.03, 0, 0.02, 0.15], [0, 0, 0.07, 0.02]],
    [[0, 0.04, 0.09, 0.02], [0, -0.05, 0.09, 0.02], [0, 0, 0.02, 0.13]],
  ];
  for (let f = 0; f < 8; f++) {
    const a = (f / 8) * TAU;
    const apo = (rAt(1.36) + 0.035) * Math.cos(Math.PI / 8) + 0.008;
    for (const [i, u] of [-0.17, 0, 0.17].entries()) {
      const g = signs[(f + i * 2) % 3].map(([x, y, w, h]) => box(w, h, 0.012, RUNE, { x, y }));
      p.glow.push(place(g, { x: Math.sin(a) * apo + Math.cos(a) * u, y: 1.36, z: Math.cos(a) * apo - Math.sin(a) * u, ry: a }));
    }
  }
  p.body.push(archAt('S', 0, rAt(0.6) * Math.cos(Math.PI / 8) - 0.01, 0.02, 0.44, 0.72, 0.1, oldDark, base + 0.1), archAt('S', 0, rAt(0.6) * Math.cos(Math.PI / 8) + 0.03, 0.03, 0.3, 0.58, 0.06, '#1b2b2a', base + 0.1));
  p.glow.push(archAt('S', 0, rAt(0.6) * Math.cos(Math.PI / 8) + 0.055, 0.03, 0.05, 0.3, 0.05, RUNE, base + 0.22));
  // The open belfry: four weathered posts under crossed beams, so the bell shows from above.
  p.body.push(cyl(0.82, 0.74, 0.16, 8, oldLight, { y: top + 0.04, ry: Math.PI / 8 }), cyl(0.6, 0.6, 0.03, 8, '#2a3331', { y: top + 0.125, ry: Math.PI / 8 }));
  const post = 0.62;
  for (const [i, [sx, sz]] of [[-1, 1], [1, 1], [1, -1], [-1, -1]].entries()) {
    const h = 0.98 + (i === 1 ? 0.1 : i === 3 ? 0.16 : 0);
    p.body.push(frustum(0.24, 0.24, 0.19, 0.19, h, i % 2 ? old : oldDark, { x: sx * post * 0.76, y: top + 0.08, z: sz * post * 0.76, ry: Math.PI / 4 }));
    p.body.push(frustum(0.28, 0.28, 0.24, 0.24, 0.09, oldLight, { x: sx * post * 0.76, y: top + 0.08 + h, z: sz * post * 0.76, ry: Math.PI / 4 }));
    p.body.push(cone(0.12, i % 2 ? 0.24 : 0.16, 4, oldDark, { x: sx * post * 0.76, y: top + 0.2 + h, z: sz * post * 0.76 }));
    p.glow.push(box(0.03, 0.3, 0.03, RUNE, { x: sx * (post * 0.76 + 0.085), y: top + 0.55, z: sz * (post * 0.76 + 0.085), ry: Math.PI / 4 }));
  }
  const hang = top + 1.03;
  for (const s of [-1, 1]) beam(p.body, [-0.52, hang - 0.02, s * 0.5], [0.52, hang - 0.02, s * 0.5], 0.05, '#5b4a38');
  beam(p.body, [0, hang, -0.62], [0, hang, 0.62], 0.075, '#6d5a45');
  for (const s of [-1, 1]) p.body.push(cyl(0.1, 0.1, 0.08, 8, C.ironDark, { y: hang, z: s * 0.3, rx: Math.PI / 2 }));
  // The bell itself, as big as a cottage door, green with age.
  p.swingAt = [0, hang, 0];
  const prof = [[0.52, -0.88], [0.49, -0.81], [0.415, -0.62], [0.36, -0.4], [0.31, -0.24], [0.19, -0.13], [0.06, -0.11]];
  for (let i = 0; i + 1 < prof.length; i++) {
    const [r0, y0] = prof[i];
    const [r1, y1] = prof[i + 1];
    p.swing.push(cyl(r1, r0, y1 - y0, 14, i === 0 ? BRONZE_DARK : i % 2 ? BRONZE : mix(BRONZE, '#8fd0b4', 0.35), { y: (y0 + y1) / 2 }));
  }
  p.swing.push(cyl(0.452, 0.464, 0.04, 14, '#d0a24c', { y: -0.7 }), cyl(0.348, 0.358, 0.035, 14, '#d0a24c', { y: -0.36 }), cyl(0.05, 0.05, 0.16, 6, C.ironDark, { y: -0.05 }), box(0.12, 0.12, 0.34, '#5b4a38', { y: 0.0 }));
  p.swing.push(cyl(0.022, 0.022, 0.5, 5, C.ironDark, { y: -0.66 }), ico(0.1, 0, C.ironDark, { y: -0.92 }));
  // Barnacles below, weed trailing in the wash, the owner's cloth above.
  for (let i = 0; i < 26; i++) {
    const a = p.rnd() * TAU;
    const y = base + 0.1 + p.rnd() ** 2 * 0.62;
    const r = rAt(y) * 0.955;
    p.body.push(cyl(0.02, 0.045 + p.rnd() * 0.025, 0.05, 5, p.rnd() < 0.5 ? '#d8d6c4' : '#b9b8a6', { x: Math.sin(a) * r, y, z: Math.cos(a) * r, rz: -Math.sin(a) * 1.4, rx: Math.cos(a) * 1.4 }));
  }
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TAU + p.rnd() * 0.3;
    const r = rAt(0.6) * 0.98;
    const len = 0.3 + p.rnd() * 0.42;
    const g = box(0.07 + p.rnd() * 0.05, len, 0.016, i % 2 ? '#4d7a3f' : '#2f5a3a', { x: Math.sin(a) * r, y: 0.86 - len / 2 + p.rnd() * 0.12, z: Math.cos(a) * r, ry: a });
    p.cloth.push(addSway(g, 0.9, 0.2, 0.025));
  }
  for (const face of ['S', 'E', 'W']) {
    const o = rAt(1.7) * Math.cos(Math.PI / 8) + 0.02;
    if (face === 'S') bannerAt(p, face, 0, 1.94, o, 0.36, 0.62, tc, { emblem: '#e9f4ee' });
    else bannerAt(p, face, face === 'E' ? o : -o, 1.94, 0, 0.36, 0.62, tc, { emblem: '#e9f4ee' });
  }
  p.fx.runes = [[0, 1.4, 0.8], [0.6, 1.4, 0.5], [-0.6, 1.4, 0.5], [0, 0.7, 0.85], [0.5, 2.6, 0.5], [-0.5, 2.6, 0.5]];
  p.fx.fires.push([0.3, 2.1, 0.4], [-0.4, 1.4, 0.6], [0.2, 0.8, 0.8]);
  p.core = { x0: -0.72, x1: 0.72, z0: -0.72, z1: 0.72, top, round: 0.72 };
}

export const SEA_BUILDERS = { shipyard: buildShipyard, oilplatform: buildOilPlatform, belltower: buildTidebell };
export const SEA_ORC_BUILDERS = { shipyard: buildKeelYard, oilplatform: buildTarRig };
export const SEA_HEIGHT = { shipyard: 2.0, oilplatform: 2.95, belltower: 3.2, oilpatch: 0.25 };
export const SEA_ORC_HEIGHT = { shipyard: 1.95, oilplatform: 2.85 };
