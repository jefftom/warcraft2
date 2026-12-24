// The ships of both fleets and the foam around them.
//
// Same conventions as the other units: the bow points to +z and y = 0 is the
// waterline. Hulls are lofted through a few stations; sails are bulging sheets
// on bones of their own so they can fill with wind. `ShipWater` draws the foam
// at every waterline and the wakes, all ships in one draw call.

import * as THREE from 'three';
import { box, cyl, cone, ico, prism, polys, mix, hash } from './geo.js';
import { SWATCH } from './palette.js';
import { COL, HALF_PI, TAU, approach, clamp01, inCombat, makeRig, rod, strut } from './unit-kit.js';
import { WATER_LEVEL } from './water.js';

const PLANK = mix(SWATCH.wood, SWATCH.woodLight, 0.35);
const DECK = mix(SWATCH.woodLight, '#e2c79a', 0.35);
const TAR = '#2b2320';
const CANVAS = '#efe4c8';
const HIDE = '#b48d5a';
const IRON = '#59616a';
const RUST = '#7c5a45';
const BONE = COL.tusk;

// ---- shipwright's helpers -------------------------------------------------------

/**
 * A hull through `stations` from stern to bow, each { z, w, y }: half width and
 * height of the rail. `bands` colours it from the keel up: bottom, lower
 * planks, upper planks, strake.
 */
export function hull(stations, bands, o = {}) {
  const { draft = 0.13, deck = 0.07, rail = 0.03, deckColor = DECK, railColor = SWATCH.woodDark, flare = 0.9 } = o;
  const list = [];
  const side = (s, k) => {
    const out = [
      [0, -draft],
      [s.w * 0.62, -draft * 0.7],
      [s.w * flare, 0.015],
      [s.w, s.y * 0.5],
      [s.w * 1.01, s.y * 0.78],
      [s.w * 0.985, s.y],
    ].map(([x, y]) => [x * k, y, s.z]);
    const inner = Math.max(0.004, s.w - rail);
    out.push([inner * k, s.y, s.z], [inner * k, s.y - deck, s.z]);
    return out;
  };
  const colors = [bands[0], bands[0], bands[1], bands[2], bands[3], railColor, mix(deckColor, '#000000', 0.45)];
  const R = stations.map((s) => side(s, 1));
  const L = stations.map((s) => side(s, -1));
  for (let i = 0; i + 1 < stations.length; i++) {
    for (let j = 0; j < colors.length; j++) {
      const c = j > 1 && j < 5 && i % 2 ? mix(colors[j], '#000000', 0.07) : colors[j];
      list.push([c, R[i][j], R[i][j + 1], R[i + 1][j + 1], R[i + 1][j]]);
      list.push([c, L[i][j], L[i + 1][j], L[i + 1][j + 1], L[i][j + 1]]);
    }
    const e = R[i].length - 1;
    list.push([i % 2 ? deckColor : mix(deckColor, '#000000', 0.08), L[i][e], L[i + 1][e], R[i + 1][e], R[i][e]]);
  }
  // The flat stern, and the blunt end of the bow if it has one.
  list.push([bands[2], ...R[0].slice(0, 6).reverse(), ...L[0].slice(1, 6)].slice());
  const last = stations.length - 1;
  if (stations[last].w > 0.03) list.push([bands[2], ...R[last].slice(0, 6), ...L[last].slice(1, 6).reverse()]);
  return polys(list);
}

/** A square sail hanging from (0, y, z), full of wind toward +z. paint(u, v) picks colours, both 0..1. */
function squareSail(y, z, wTop, wBottom, h, bulge, paint, nx = 6, ny = 5) {
  const at = (i, j) => {
    const u = i / nx;
    const v = j / ny;
    const w = wTop + (wBottom - wTop) * v;
    const belly = Math.sin(Math.PI * u) ** 0.7 * Math.sin(Math.PI * (0.12 + v * 0.76));
    return [(u - 0.5) * w, y - h * v + (v > 0.99 ? Math.sin(Math.PI * u) * h * 0.09 : 0), z + 0.02 + belly * bulge];
  };
  const list = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) list.push([paint((i + 0.5) / nx, (j + 0.5) / ny), at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]);
  return polys(list, true);
}

/** A three-cornered sail through the given corners, bulging sideways by `bulge`. */
function triSail(a, b, c, bulge, paint, n = 4) {
  const at = (i, j) => {
    const v = j / n;
    const u = i / n;
    const p = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * v + (c[k] - b[k]) * u * v);
    p[0] += Math.sin(Math.PI * v) * Math.sin(Math.PI * Math.min(1, u + 0.15)) * bulge;
    return p;
  };
  const list = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) list.push([paint((i + 0.5) / n, (j + 0.5) / n), at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]);
  return polys(list, true);
}

/** Team-coloured canvas with a light emblem: a wave crest under a dot. */
const seaCloth = (tc) => (u, v) => {
  const x = Math.abs(u - 0.5);
  if (v < 0.2 || v > 0.8) return tc.main;
  if (x < 0.1) return CANVAS;
  return x < 0.26 && v > 0.4 && v < 0.6 ? CANVAS : tc.main;
};
const plainCloth = (tc) => (u, v) => (v < 0.2 ? tc.light : v > 0.8 ? tc.dark : tc.main);
/** Ragged stripes for the orcs. */
const stripes = (tc) => (u) => (Math.floor(u * 6) % 2 ? mix(CANVAS, HIDE, 0.35) : tc.main);

function mast(k, z, h, r, foot = 0.1, x = 0) {
  k.m(cyl(r * 0.62, r, h - foot, 6, SWATCH.woodDark, { x, y: (h + foot) / 2, z }));
}

const yard = (y, z, w, r = 0.016) => cyl(r, r, w, 5, SWATCH.woodDark, { y, z, rz: HALF_PI });

export function pennant(k, y, z, w, h, tc) {
  k.m(polys([[tc.main, [0, y, z], [0, y - h, z], [0, y - h * 0.62, z - w]], [tc.light, [0.002, y - h * 0.35, z], [0.002, y - h * 0.62, z], [0.002, y - h * 0.58, z - w * 0.8]]], true));
}

/** A gun poking out of side s (1 is +x) of the hull, with its open port. */
function gun(k, x, y, z, s, size = 1) {
  k.m(box(0.02, 0.085 * size, 0.085 * size, '#231a14', { x: s * (x + 0.002), y, z }));
  k.m(box(0.055 * size, 0.012, 0.085 * size, SWATCH.woodDark, { x: s * (x + 0.026 * size), y: y + 0.052 * size, z, rz: -0.35 * s }));
  k.x(cyl(0.024 * size, 0.031 * size, 0.13 * size, 6, '#3d4248', { x: s * (x + 0.05 * size), y, z, rz: -HALF_PI * s }));
}

function barrel(k, x, y, z, r, len, color, t = {}) {
  k.m(cyl(r, r, len, 8, color, { x, y, z, ...t }), cyl(r * 1.05, r * 1.05, len * 0.12, 8, SWATCH.ironDark, { x, y, z, ...t }));
}

/** Somebody's head and shoulders over the rail: a helmet in team colour. */
function passenger(k, x, y, z, tc, orc) {
  const skin = orc ? COL.orc : SWATCH.skin;
  k.m(cyl(0.05, 0.062, 0.14, 6, tc.main, { x, y: y + 0.07, z }));
  k.m(ico(0.052, 0, skin, { x, y: y + 0.18, z }));
  k.x(cyl(0.02, 0.058, 0.05, 6, orc ? SWATCH.ironDark : SWATCH.steel, { x, y: y + 0.222, z }));
  if (orc) for (const s of [1, -1]) k.m(cone(0.016, 0.06, 4, COL.horn, { x: x + s * 0.06, y: y + 0.24, z, rz: -s * 0.5 }));
  else k.m(box(0.018, 0.05, 0.09, tc.light, { x, y: y + 0.255, z }));
}

function crate(k, x, y, z, s, ry = 0) {
  k.m(box(s, s, s, SWATCH.woodLight, { x, y: y + s / 2, z, ry }), box(s * 1.05, s * 0.16, s * 1.05, SWATCH.wood, { x, y: y + s * 0.5, z, ry }));
}

const lantern = (k, x, y, z, r = 0.026) => k.x(cyl(0.006, 0.006, 0.07, 4, SWATCH.goldDark, { x, y: y - 0.04, z })).g(ico(r, 0, SWATCH.glow, { x, y, z }));

// ---- human ships ------------------------------------------------------------------

function buildTanker(k, tc) {
  k.on('hull');
  k.m(
    hull(
      [
        { z: -0.62, w: 0.19, y: 0.36 },
        { z: -0.44, w: 0.27, y: 0.31 },
        { z: -0.1, w: 0.305, y: 0.25 },
        { z: 0.26, w: 0.29, y: 0.26 },
        { z: 0.5, w: 0.2, y: 0.32 },
        { z: 0.62, w: 0.1, y: 0.37 },
        { z: 0.67, w: 0.02, y: 0.4 },
      ],
      [TAR, SWATCH.wood, PLANK, tc.main],
    ),
  );
  // Wheelhouse aft under a team-coloured roof.
  k.m(box(0.3, 0.2, 0.22, SWATCH.plaster, { y: 0.36, z: -0.44 }));
  k.m(box(0.32, 0.025, 0.24, SWATCH.woodDark, { y: 0.27, z: -0.44 }));
  for (const s of [1, -1]) k.m(box(0.03, 0.2, 0.03, SWATCH.woodDark, { x: 0.15 * s, y: 0.36, z: -0.325 }));
  k.m(prism([[-0.2, 0], [0.2, 0], [0, 0.13]], 0.31, tc.main, { y: 0.455, z: -0.44 }));
  k.m(box(0.03, 0.03, 0.33, tc.light, { y: 0.585, z: -0.44 }));
  for (const x of [-0.07, 0.07]) k.g(box(0.07, 0.07, 0.012, SWATCH.glow, { x, y: 0.39, z: -0.324 }));
  // Empty cradles amidships, and a loading boom.
  for (const z of [-0.2, 0.02, 0.24]) k.m(box(0.44, 0.045, 0.05, SWATCH.woodDark, { y: 0.215, z }));
  for (const s of [1, -1]) k.m(box(0.035, 0.09, 0.52, SWATCH.wood, { x: 0.215 * s, y: 0.235, z: 0.02 }));
  mast(k, 0.36, 1.0, 0.032);
  k.m(yard(0.93, 0.375, 0.44));
  for (const s of [1, -1]) k.m(strut([0, 0.94, 0.36], [0.24 * s, 0.27, 0.2], 0.008, 0.008, COL.string));
  k.m(rod([0, 0.36, 0.33], [0, 0.72, -0.1], 0.022, 0.014, 5, SWATCH.woodLight), strut([0, 0.72, -0.1], [0, 0.42, -0.08], 0.008, 0.008, COL.string));
  k.x(ico(0.028, 0, SWATCH.iron, { y: 0.41, z: -0.08 }));
  lantern(k, 0, 0.46, 0.6);
  k.on('sail').m(squareSail(0.92, 0.375, 0.4, 0.44, 0.42, 0.13, plainCloth(tc), 5, 4));
  k.on('flag');
  pennant(k, 1.08, 0.36, 0.26, 0.11, tc);
  // The oil: five fat casks, still dripping.
  k.on('oil');
  for (const [x, y, z] of [[-0.12, 0.31, -0.18], [0.12, 0.31, -0.18], [-0.12, 0.31, 0.16], [0.12, 0.31, 0.16], [0, 0.49, -0.01]]) barrel(k, x, y, z, 0.105, 0.28, y > 0.4 ? '#4a3a2c' : '#3b2f27', { rx: HALF_PI });
  for (const [x, y, z] of [[-0.05, 0.4, 0.3], [0.13, 0.425, 0.05], [-0.14, 0.42, -0.1]]) k.x(ico(0.035, 0, '#17141c', { x, y, z, sy: 0.5 }));
}

function buildFerry(k, tc) {
  k.on('hull');
  k.m(
    hull(
      [
        { z: -0.68, w: 0.27, y: 0.27 },
        { z: -0.5, w: 0.33, y: 0.24 },
        { z: 0, w: 0.35, y: 0.21 },
        { z: 0.42, w: 0.34, y: 0.21 },
        { z: 0.62, w: 0.28, y: 0.23 },
      ],
      [TAR, SWATCH.wood, PLANK, tc.main],
      { deck: 0.1, rail: 0.035 },
    ),
  );
  // Benches along the hold and a steering deck aft.
  for (const z of [-0.12, 0.12, 0.36]) k.m(box(0.6, 0.02, 0.055, SWATCH.wood, { y: 0.15, z }));
  k.m(box(0.52, 0.12, 0.2, SWATCH.woodLight, { y: 0.22, z: -0.55 }), box(0.56, 0.03, 0.24, SWATCH.woodDark, { y: 0.285, z: -0.55 }));
  for (const s of [1, -1]) {
    k.m(box(0.03, 0.14, 0.03, SWATCH.woodDark, { x: 0.26 * s, y: 0.36, z: -0.65 }));
    k.m(strut([0.32 * s, 0.3, -0.35], [0.31 * s, 0.3, 0.56], 0.02, 0.02, SWATCH.woodLight));
    for (const z of [-0.2, 0.05, 0.3, 0.54]) k.m(box(0.022, 0.1, 0.022, SWATCH.woodDark, { x: 0.32 * s, y: 0.25, z }));
    // Rope fenders over the side.
    for (const z of [-0.3, 0.1, 0.4]) k.m(cyl(0.032, 0.032, 0.11, 5, COL.linenDark, { x: 0.375 * s, y: 0.12, z }));
  }
  k.m(box(0.56, 0.025, 0.025, SWATCH.woodDark, { y: 0.43, z: -0.65 }));
  // Steering oar.
  k.m(rod([0.1, 0.44, -0.56], [0.22, -0.02, -0.86], 0.014, 0.014, 5, SWATCH.woodLight), box(0.02, 0.2, 0.09, SWATCH.wood, { x: 0.215, y: 0.03, z: -0.82, rx: 0.5 }));
  mast(k, -0.36, 1.12, 0.034);
  k.m(strut([0, 1.02, -0.36], [0.3, 0.24, -0.3], 0.008, 0.008, COL.string), strut([0, 1.02, -0.36], [-0.3, 0.24, -0.3], 0.008, 0.008, COL.string));
  lantern(k, 0.25, 0.47, -0.66);
  // A big slanting sail that leaves the hold open to view.
  k.on('sail');
  k.m(rod([0, 0.52, 0.32], [0, 1.24, -0.62], 0.014, 0.014, 5, SWATCH.woodDark));
  k.m(triSail([0, 0.53, 0.31], [0, 1.23, -0.61], [0, 0.44, -0.62], 0.13, (u, v) => (v > 0.72 && u < 0.5 ? CANVAS : u > 0.7 ? tc.dark : tc.main)));
  k.on('flag');
  pennant(k, 1.24, -0.36, 0.24, 0.1, tc);
  // The landing ramp, hinged at the bow.
  k.on('ramp');
  k.m(box(0.5, 0.03, 0.26, SWATCH.woodLight, { y: 0.225, z: 0.75 }));
  for (const z of [0.68, 0.76, 0.84]) k.m(box(0.52, 0.018, 0.02, SWATCH.woodDark, { y: 0.245, z }));
  loads(k, tc, false, 0.13, [[-0.17, 0.02], [0.17, 0.02], [-0.17, 0.26], [0.17, 0.26], [-0.16, -0.22], [0.16, -0.22]]);
}

/** What a transport carries: pairs of passengers and some crates, shown as it fills up. */
function loads(k, tc, orc, y, at) {
  for (let i = 0; i < 3; i++) {
    k.on(`load${i}`);
    for (const [x, z] of at.slice(i * 2, i * 2 + 2)) passenger(k, x, y, z, tc, orc);
  }
  k.on('load0');
  crate(k, 0, y, at[0][1] + 0.07, 0.11, 0.3);
  k.on('load1');
  crate(k, 0.015, y, at[2][1] + 0.02, 0.09, -0.2);
}

function buildFrigate(k, tc) {
  k.on('hull');
  k.m(
    hull(
      [
        { z: -0.7, w: 0.17, y: 0.44 },
        { z: -0.52, w: 0.215, y: 0.41 },
        { z: -0.42, w: 0.225, y: 0.3 },
        { z: -0.05, w: 0.24, y: 0.27 },
        { z: 0.3, w: 0.21, y: 0.28 },
        { z: 0.54, w: 0.12, y: 0.33 },
        { z: 0.7, w: 0.02, y: 0.39 },
      ],
      [TAR, PLANK, mix(PLANK, CANVAS, 0.4), tc.main],
    ),
  );
  // Quarterdeck, stern windows and lanterns.
  k.m(box(0.4, 0.03, 0.27, DECK, { y: 0.39, z: -0.56 }), box(0.36, 0.1, 0.02, SWATCH.woodDark, { y: 0.33, z: -0.425 }));
  k.m(box(0.38, 0.025, 0.03, SWATCH.goldDark, { y: 0.445, z: -0.7 }), box(0.34, 0.03, 0.02, tc.light, { y: 0.23, z: -0.708 }));
  for (const x of [-0.09, 0, 0.09]) k.g(box(0.06, 0.08, 0.012, SWATCH.glow, { x, y: 0.33, z: -0.706 }));
  for (const s of [1, -1]) lantern(k, 0.15 * s, 0.53, -0.7);
  k.x(cyl(0.05, 0.05, 0.018, 8, SWATCH.goldDark, { y: 0.47, z: -0.52, rx: HALF_PI }));
  k.m(rod([0, 0.36, 0.6], [0, 0.55, 0.98], 0.022, 0.011, 5, SWATCH.woodDark));
  k.x(cone(0.04, 0.12, 5, SWATCH.gold, { y: 0.36, z: 0.73, rx: 0.9 }));
  // Masts and shrouds.
  mast(k, 0.26, 1.24, 0.03);
  mast(k, -0.18, 1.46, 0.034);
  for (const [z, top, w, r] of [[0.27, 0.86, 0.5, 0.015], [0.27, 1.18, 0.36, 0.013], [-0.165, 0.96, 0.58, 0.017], [-0.165, 1.38, 0.42, 0.014]]) k.m(yard(top, z, w, r));
  for (const s of [1, -1]) {
    for (const [z, top] of [[0.26, 1.0], [-0.18, 1.2]]) for (const dz of [-0.07, 0.05]) k.m(strut([0.012 * s, top, z], [0.225 * s, 0.28, z + dz], 0.007, 0.007, COL.string));
  }
  k.m(cyl(0.055, 0.04, 0.05, 7, SWATCH.wood, { y: 1.0, z: -0.18 }));
  k.on('sail').m(squareSail(0.95, -0.165, 0.52, 0.56, 0.42, 0.17, seaCloth(tc)), squareSail(1.37, -0.165, 0.38, 0.52, 0.36, 0.12, (u, v) => (v < 0.3 ? tc.light : tc.main), 4, 4));
  k.on('sailF').m(squareSail(0.85, 0.27, 0.45, 0.48, 0.38, 0.14, (u, v) => (v > 0.75 ? tc.dark : tc.main), 5, 4), squareSail(1.17, 0.27, 0.32, 0.44, 0.27, 0.1, () => CANVAS, 4, 3));
  k.m(triSail([0, 1.12, 0.3], [0, 0.56, 0.95], [0, 0.4, 0.42], 0.08, () => CANVAS, 3));
  k.on('flag');
  pennant(k, 1.58, -0.18, 0.34, 0.13, tc);
  for (const [name, s] of [['gunsL', 1], ['gunsR', -1]]) {
    k.on(name);
    for (const z of [-0.28, -0.04, 0.2]) gun(k, z > 0.1 ? 0.215 : 0.232, 0.155, z, s, 1.15);
  }
}

function buildLiner(k, tc) {
  const cream = mix(PLANK, CANVAS, 0.55);
  k.on('hull');
  k.m(
    hull(
      [
        { z: -0.9, w: 0.23, y: 0.74 },
        { z: -0.7, w: 0.29, y: 0.68 },
        { z: -0.58, w: 0.31, y: 0.5 },
        { z: -0.15, w: 0.33, y: 0.45 },
        { z: 0.3, w: 0.31, y: 0.46 },
        { z: 0.6, w: 0.22, y: 0.55 },
        { z: 0.8, w: 0.1, y: 0.62 },
        { z: 0.88, w: 0.02, y: 0.66 },
      ],
      [TAR, SWATCH.woodDark, cream, tc.main],
      { draft: 0.18 },
    ),
  );
  // Gold strakes between the gun decks.
  for (const s of [1, -1]) for (const [a, b, wa, wb, y] of [[-0.6, -0.15, 0.322, 0.338, 0.235], [-0.15, 0.3, 0.338, 0.318, 0.235], [0.3, 0.6, 0.318, 0.226, 0.245]]) k.m(strut([wa * s, y, a], [wb * s, y, b], 0.02, 0.02, SWATCH.gold));
  // Stern castle: two rows of lit windows under gilded cornices.
  k.m(box(0.5, 0.03, 0.34, DECK, { y: 0.655, z: -0.74 }), box(0.52, 0.16, 0.02, SWATCH.woodDark, { y: 0.56, z: -0.575 }));
  for (const y of [0.3, 0.47, 0.64]) k.m(box(0.5 - (0.64 - y) * 0.25, 0.028, 0.04, SWATCH.gold, { y, z: -0.905 }));
  for (const y of [0.385, 0.555]) for (const x of [-0.14, -0.047, 0.047, 0.14]) k.g(box(0.06, 0.1, 0.014, SWATCH.glow, { x, y, z: -0.908 }));
  k.m(prism([[-0.26, 0], [0.26, 0], [0.14, 0.08], [0, 0.12], [-0.14, 0.08]], 0.035, tc.main, { y: 0.75, z: -0.9 }), prism([[-0.07, 0], [0.07, 0], [0, 0.08]], 0.05, SWATCH.gold, { y: 0.765, z: -0.9 }));
  for (const s of [1, -1]) lantern(k, 0.2 * s, 0.9, -0.9, 0.036);
  lantern(k, 0, 0.99, -0.9, 0.04);
  // Figurehead: a leaping golden dolphin under the bowsprit.
  k.m(rod([0, 0.6, 0.78], [0, 0.88, 1.24], 0.03, 0.013, 6, SWATCH.woodDark));
  k.x(rod([0, 0.38, 0.82], [0, 0.55, 0.96], 0.05, 0.045, 6, SWATCH.gold), rod([0, 0.55, 0.96], [0, 0.53, 1.08], 0.045, 0.012, 6, SWATCH.gold), cone(0.03, 0.08, 4, SWATCH.gold, { y: 0.6, z: 0.92, rx: -0.4 }));
  // Three masts.
  const masts = [[0.5, 1.58, 0.034], [0.0, 1.86, 0.04], [-0.48, 1.5, 0.032]];
  for (const [z, h, r] of masts) mast(k, z, h, r, 0.35);
  const sails = [
    ['sailF', 0.5, [[1.08, 0.58, 0.62, 0.42, 0.18], [1.5, 0.42, 0.56, 0.36, 0.13]]],
    ['sail', 0.0, [[1.2, 0.7, 0.74, 0.5, 0.21], [1.72, 0.5, 0.66, 0.44, 0.15]]],
    ['sailB', -0.48, [[1.42, 0.42, 0.52, 0.42, 0.13]]],
  ];
  for (const [bone, z, rows] of sails) {
    rows.forEach(([y, wt, wb, h, bulge], i) => {
      k.on('hull').m(yard(y + 0.01, z + 0.02, wt + 0.08, 0.018));
      k.on(bone).m(squareSail(y, z + 0.02, wt, wb, h, bulge, bone === 'sail' && i === 0 ? seaCloth(tc) : i ? (u, v) => (v < 0.26 ? tc.main : v > 0.8 ? tc.main : CANVAS) : (u, v) => (v > 0.78 ? tc.light : tc.main), i ? 4 : 6, i ? 4 : 5));
    });
  }
  k.on('sailF').m(triSail([0, 1.42, 0.55], [0, 0.88, 1.2], [0, 0.66, 0.66], 0.1, () => CANVAS, 3));
  k.on('hull');
  for (const s of [1, -1]) {
    for (const [z, h] of masts) for (const dz of [-0.09, 0.06]) k.m(strut([0.014 * s, h - 0.32, z], [(z > 0.4 ? 0.25 : 0.305) * s, 0.48, z + dz], 0.008, 0.008, COL.string));
  }
  k.m(cyl(0.07, 0.05, 0.06, 7, SWATCH.wood, { y: 1.27, z: 0 }), cyl(0.055, 0.04, 0.05, 7, SWATCH.wood, { y: 1.13, z: 0.5 }));
  k.on('flag');
  pennant(k, 2.0, 0, 0.44, 0.17, tc);
  pennant(k, 1.66, 0.5, 0.26, 0.11, tc);
  for (const [name, s] of [['gunsL', 1], ['gunsR', -1]]) {
    k.on(name);
    for (const z of [-0.46, -0.24, -0.02, 0.2, 0.42]) gun(k, z > 0.4 ? 0.275 : z < -0.4 ? 0.315 : 0.325, 0.15, z, s, 1.2);
    for (const z of [-0.35, -0.13, 0.09, 0.31]) gun(k, z > 0.3 ? 0.306 : 0.328, 0.33, z, s, 1.05);
  }
}

// ---- orc ships ----------------------------------------------------------------------

/** A tusk or horn curving through three points. */
function tusk(k, a, b, c, r, color = BONE) {
  k.m(rod(a, b, r, r * 0.72, 5, mix(color, SWATCH.leather, 0.25)), rod(b, c, r * 0.72, 0.004, 5, color));
}

/** A patched hide sail on a crooked yard. */
const patchwork = (tc) => (u, v) => {
  const n = hash(Math.floor(u * 5) * 13 + Math.floor(v * 4) * 7 + 3);
  return n < 0.2 ? HIDE : n < 0.32 ? mix(HIDE, '#ffffff', 0.3) : n > 0.8 ? tc.dark : tc.main;
};

function skullHead(k, y, z, s) {
  k.m(ico(0.5 * s, 1, BONE, { y, z, sy: 0.8 }), box(0.5 * s, 0.4 * s, 0.5 * s, BONE, { y: y - 0.3 * s, z: z + 0.35 * s, shade: -0.06 }));
  for (const x of [-1, 1]) {
    k.m(ico(0.15 * s, 0, COL.eye, { x: x * 0.22 * s, y: y + 0.03 * s, z: z + 0.4 * s }));
    tusk(k, [x * 0.4 * s, y + 0.2 * s, z], [x * 0.95 * s, y + 0.3 * s, z + 0.1 * s], [x * 1.1 * s, y + 0.95 * s, z + 0.3 * s], 0.13 * s);
  }
}

function buildTarBarge(k, tc) {
  const dark = mix(SWATCH.bark, SWATCH.wood, 0.35);
  k.on('hull');
  k.m(
    hull(
      [
        { z: -0.62, w: 0.25, y: 0.34 },
        { z: -0.42, w: 0.31, y: 0.27 },
        { z: 0, w: 0.33, y: 0.23 },
        { z: 0.36, w: 0.31, y: 0.26 },
        { z: 0.58, w: 0.21, y: 0.35 },
        { z: 0.66, w: 0.14, y: 0.38 },
      ],
      [TAR, dark, mix(dark, SWATCH.wood, 0.4), mix(dark, HIDE, 0.25)],
      { deckColor: SWATCH.wood, railColor: SWATCH.bark },
    ),
  );
  for (const s of [1, -1]) {
    for (const [z, x] of [[-0.42, 0.315], [0, 0.335], [0.36, 0.315]]) k.x(box(0.03, 0.26, 0.055, SWATCH.ironDark, { x: x * s, y: 0.13, z }));
    tusk(k, [0.12 * s, 0.24, 0.6], [0.2 * s, 0.34, 0.84], [0.1 * s, 0.6, 0.94], 0.045);
  }
  k.m(prism([[-0.15, 0.13], [0.15, 0.13], [0.11, -0.06], [0, -0.14], [-0.11, -0.06]], 0.03, tc.main, { y: 0.27, z: 0.675 }));
  // A hide tent aft and a tar pot on the boil in the bow.
  k.m(prism([[-0.24, 0], [0.24, 0], [0.03, 0.34], [-0.03, 0.34]], 0.3, tc.main, { y: 0.26, z: -0.43 }), prism([[-0.12, 0], [0.12, 0], [0.02, 0.24], [-0.02, 0.24]], 0.31, '#2a1c12', { y: 0.26, z: -0.43 }));
  for (const z of [-0.59, -0.27]) for (const s of [1, -1]) k.m(rod([0.27 * s, 0.24, z], [-0.07 * s, 0.7, z], 0.02, 0.014, 5, SWATCH.woodLight));
  k.x(cyl(0.115, 0.08, 0.13, 8, SWATCH.ironDark, { y: 0.27, z: 0.38 }));
  k.g(cyl(0.095, 0.095, 0.012, 8, '#ff7a1e', { y: 0.335, z: 0.38 }), cyl(0.05, 0.05, 0.014, 6, '#ffd36b', { y: 0.337, z: 0.38 }));
  k.m(box(0.5, 0.045, 0.05, SWATCH.bark, { y: 0.2, z: -0.16 }), box(0.5, 0.045, 0.05, SWATCH.bark, { y: 0.2, z: 0.16 }));
  mast(k, 0.12, 1.02, 0.036, 0.1);
  k.m(rod([-0.27, 0.9, 0.14], [0.27, 0.95, 0.14], 0.019, 0.015, 5, SWATCH.woodLight));
  k.on('sail').m(squareSail(0.92, 0.14, 0.46, 0.42, 0.42, 0.13, patchwork(tc), 5, 4));
  k.on('flag');
  pennant(k, 1.12, 0.12, 0.24, 0.12, tc);
  k.on('oil');
  for (const [x, y, z, r] of [[-0.16, 0.3, 0.14, 0.09], [0.16, 0.3, 0.14, 0.095], [-0.15, 0.3, -0.12, 0.1], [0.15, 0.3, -0.12, 0.09], [0.0, 0.3, 0.0, 0.1]]) {
    k.m(cyl(r * 0.82, r, 0.2, 8, '#3b2a20', { x, y, z }));
    k.x(cyl(r * 0.86, r * 0.86, 0.03, 8, SWATCH.ironDark, { x, y: y + 0.09, z }), cyl(r * 0.68, r * 0.68, 0.02, 7, '#120f17', { x, y: y + 0.107, z }));
  }
}

function buildWarRaft(k, tc) {
  k.on('hull');
  // Rough logs lashed over a pair of floats.
  for (let i = 0; i < 7; i++) {
    const x = -0.33 + i * 0.11;
    const len = 1.26 + hash(i * 17 + 5) * 0.16 - Math.abs(i - 3) * 0.05;
    const z = (hash(i * 23) - 0.5) * 0.06;
    k.m(cyl(0.062, 0.066, len, 6, i % 2 ? SWATCH.bark : mix(SWATCH.bark, SWATCH.wood, 0.6), { x, y: 0.055, z, rx: HALF_PI }), cyl(0.05, 0.05, len + 0.012, 6, SWATCH.woodLight, { x, y: 0.055, z, rx: HALF_PI }));
  }
  for (const z of [-0.45, 0, 0.45]) k.m(cyl(0.034, 0.034, 0.86, 5, SWATCH.woodLight, { y: 0.13, z, rz: HALF_PI }));
  // A wall of sharpened stakes with hides stretched between.
  for (const s of [1, -1]) {
    for (let i = 0; i < 8; i++) {
      const z = -0.5 + i * 0.145;
      const h = 0.27 + hash(i * 7 + (s > 0 ? 1 : 40)) * 0.07;
      k.m(cyl(0.026, 0.03, h, 5, i % 3 ? SWATCH.wood : SWATCH.bark, { x: 0.385 * s, y: 0.1 + h / 2, z, rz: -0.12 * s }), cone(0.026, 0.08, 5, BONE, { x: (0.385 + h * 0.06) * s, y: 0.13 + h, z, rz: -0.12 * s }));
    }
    k.m(box(0.022, 0.16, 0.42, tc.main, { x: 0.425 * s, y: 0.24, z: 0.2, rz: -0.12 * s }), box(0.022, 0.16, 0.34, HIDE, { x: 0.425 * s, y: 0.24, z: -0.24, rz: -0.12 * s }));
    k.m(box(0.024, 0.03, 0.42, tc.light, { x: 0.416 * s, y: 0.17, z: 0.2, rz: -0.12 * s }));
  }
  k.m(strut([-0.36, 0.42, -0.62], [0.36, 0.42, -0.62], 0.03, 0.03, SWATCH.woodLight));
  for (const s of [1, -1]) k.m(rod([0.35 * s, 0.05, -0.62], [0.33 * s, 0.5, -0.62], 0.028, 0.02, 5, SWATCH.wood));
  skullHead(k, 0.27, 0.68, 0.24);
  k.m(rod([0, 0.05, 0.62], [0, 0.3, 0.64], 0.04, 0.035, 5, SWATCH.woodDark));
  mast(k, -0.34, 1.16, 0.04, 0.1);
  k.m(rod([-0.36, 1.04, -0.31], [0.36, 1.09, -0.31], 0.022, 0.018, 5, SWATCH.woodLight));
  for (const s of [1, -1]) k.m(strut([0, 1.0, -0.34], [0.36 * s, 0.3, -0.6], 0.01, 0.01, COL.linenDark));
  k.g(ico(0.05, 0, '#ffb347', { x: 0.33, y: 0.55, z: -0.62 }), cone(0.03, 0.1, 5, '#ffe08a', { x: 0.33, y: 0.61, z: -0.62 }));
  k.on('sail').m(squareSail(1.05, -0.31, 0.6, 0.56, 0.46, 0.15, patchwork(tc), 5, 4));
  k.on('flag');
  pennant(k, 1.28, -0.34, 0.26, 0.13, tc);
  loads(k, tc, true, 0.12, [[-0.19, 0.06], [0.19, 0.06], [-0.18, 0.32], [0.18, 0.32], [-0.18, -0.18], [0.18, -0.18]]);
}

function buildLongship(k, tc) {
  const wood = mix(SWATCH.wood, SWATCH.bark, 0.25);
  k.on('hull');
  k.m(
    hull(
      [
        { z: -0.76, w: 0.02, y: 0.46 },
        { z: -0.62, w: 0.1, y: 0.33 },
        { z: -0.36, w: 0.19, y: 0.23 },
        { z: 0, w: 0.225, y: 0.2 },
        { z: 0.36, w: 0.19, y: 0.23 },
        { z: 0.62, w: 0.1, y: 0.33 },
        { z: 0.76, w: 0.02, y: 0.46 },
      ],
      [TAR, wood, mix(wood, SWATCH.woodLight, 0.3), SWATCH.woodDark],
      { deck: 0.08 },
    ),
  );
  for (const z of [-0.3, -0.05, 0.2, 0.4]) k.m(box(0.34, 0.02, 0.05, SWATCH.woodDark, { y: 0.17, z }));
  // Beast-headed prow and a curled tail.
  k.m(rod([0, 0.3, 0.7], [0, 0.62, 0.84], 0.06, 0.05, 6, wood), rod([0, 0.62, 0.84], [0, 0.83, 0.8], 0.05, 0.045, 6, wood));
  k.m(box(0.12, 0.11, 0.17, tc.main, { y: 0.87, z: 0.85, rx: 0.12 }), box(0.09, 0.05, 0.16, tc.main, { y: 0.875, z: 0.97, rx: 0.15 }), box(0.08, 0.035, 0.15, tc.dark, { y: 0.8, z: 0.95, rx: 0.4 }));
  for (const s of [1, -1]) {
    k.g(box(0.02, 0.025, 0.03, COL.amber, { x: 0.061 * s, y: 0.9, z: 0.89 }));
    k.m(cone(0.012, 0.05, 4, BONE, { x: 0.03 * s, y: 0.845, z: 1.02, rx: Math.PI }));
    tusk(k, [0.05 * s, 0.92, 0.8], [0.11 * s, 0.98, 0.7], [0.1 * s, 1.1, 0.66], 0.024);
  }
  k.m(rod([0, 0.42, -0.74], [0, 0.74, -0.86], 0.045, 0.035, 6, wood), rod([0, 0.74, -0.86], [0, 0.86, -0.74], 0.035, 0.022, 6, wood), ico(0.04, 0, tc.light, { y: 0.87, z: -0.73 }));
  // Shields along the rail.
  for (const s of [1, -1]) {
    for (let i = 0; i < 5; i++) {
      const z = -0.42 + i * 0.2;
      const x = 0.232 - Math.abs(z) * 0.1;
      k.m(cyl(0.085, 0.085, 0.022, 8, i % 2 ? CANVAS : tc.main, { x: x * s, y: 0.2, z, rz: HALF_PI }), cyl(0.045, 0.045, 0.03, 6, i % 2 ? tc.main : tc.light, { x: x * s, y: 0.2, z, rz: HALF_PI }));
      k.x(ico(0.024, 0, SWATCH.iron, { x: (x + 0.018) * s, y: 0.2, z }));
    }
  }
  // Bow gun on a swivel.
  k.on('guns');
  k.m(cyl(0.04, 0.05, 0.12, 6, SWATCH.woodDark, { y: 0.25, z: 0.46 }));
  k.x(cyl(0.035, 0.05, 0.26, 7, '#3d4248', { y: 0.34, z: 0.52, rx: HALF_PI - 0.12 }), cyl(0.05, 0.05, 0.03, 7, SWATCH.ironDark, { y: 0.355, z: 0.64, rx: HALF_PI - 0.12 }));
  k.on('hull');
  mast(k, -0.02, 1.22, 0.034, 0.1);
  k.m(yard(1.1, 0.01, 0.76, 0.018));
  for (const s of [1, -1]) k.m(strut([0, 1.12, -0.02], [0.2 * s, 0.22, -0.26], 0.007, 0.007, COL.string), strut([0, 1.12, -0.02], [0, 0.42, 0.66 * s], 0.007, 0.007, COL.string));
  k.on('sail').m(squareSail(1.09, 0.01, 0.7, 0.66, 0.56, 0.2, stripes(tc), 6, 5));
  k.on('flag');
  pennant(k, 1.34, -0.02, 0.3, 0.12, tc);
  for (const [name, s] of [['oarsL', 1], ['oarsR', -1]]) {
    k.on(name);
    for (const z of [-0.32, -0.12, 0.08, 0.28]) k.m(rod([0.16 * s, 0.24, z], [0.54 * s, -0.01, z], 0.011, 0.011, 4, SWATCH.woodLight), box(0.13, 0.015, 0.05, SWATCH.woodLight, { x: 0.56 * s, y: -0.022, z, rz: -0.58 * s }));
  }
}

function buildIronjaw(k, tc) {
  k.on('hull');
  k.x(
    hull(
      [
        { z: -0.88, w: 0.24, y: 0.36 },
        { z: -0.68, w: 0.33, y: 0.36 },
        { z: -0.2, w: 0.37, y: 0.34 },
        { z: 0.3, w: 0.36, y: 0.35 },
        { z: 0.62, w: 0.28, y: 0.4 },
        { z: 0.78, w: 0.19, y: 0.44 },
      ],
      ['#33302f', IRON, mix(IRON, '#000000', 0.12), RUST],
      { draft: 0.16, deckColor: mix(IRON, SWATCH.wood, 0.45), railColor: '#3c4046' },
    ),
  );
  // Riveted plates.
  for (const s of [1, -1]) for (const z of [-0.55, -0.3, 0.3, 0.52]) k.x(box(0.03, 0.24, 0.035, '#454b52', { x: (z > 0.4 ? 0.315 : 0.355) * s, y: 0.17, z }), ico(0.022, 0, SWATCH.iron, { x: (z > 0.4 ? 0.335 : 0.372) * s, y: 0.26, z }));
  // The jaws: an armoured snout over a ram, both full of teeth.
  k.x(prism([[-0.24, 0], [0.24, 0], [0.2, 0.17], [0.08, 0.25], [-0.08, 0.25], [-0.2, 0.17]], 0.3, IRON, { y: 0.34, z: 0.84 }), prism([[-0.2, 0], [0.2, 0], [0.12, 0.13], [-0.12, 0.13]], 0.14, IRON, { y: 0.35, z: 1.04 }));
  k.x(prism([[-0.24, 0.2], [0.24, 0.2], [0.05, 0.86], [-0.05, 0.86]], 0.09, '#444a51', { y: 0.05, z: 0.36, rx: HALF_PI }));
  for (const s of [1, -1]) {
    for (const [x, z, h] of [[0.055, 1.13, 0.13], [0.16, 1.06, 0.13], [0.225, 0.92, 0.14], [0.235, 0.78, 0.12]]) k.m(cone(0.036, h, 5, BONE, { x: x * s, y: 0.345 - h / 2, z, rx: Math.PI }));
    for (const [x, z, h] of [[0.06, 1.16, 0.13], [0.13, 0.98, 0.12], [0.18, 0.84, 0.12]]) k.m(cone(0.034, h, 5, BONE, { x: x * s, y: 0.05 + h / 2, z }));
    k.g(box(0.085, 0.045, 0.03, '#ffb347', { x: 0.13 * s, y: 0.5, z: 0.985, rz: 0.42 * s }));
    k.m(box(0.12, 0.03, 0.05, '#33373c', { x: 0.13 * s, y: 0.54, z: 0.985, rz: 0.42 * s }));
    tusk(k, [0.22 * s, 0.4, 0.78], [0.42 * s, 0.5, 0.92], [0.36 * s, 0.68, 1.12], 0.055);
  }
  k.g(box(0.36, 0.1, 0.02, '#c2481a', { y: 0.27, z: 0.8 }));
  // Bridge under an awning, with stacks behind it.
  k.x(box(0.42, 0.2, 0.36, mix(IRON, '#ffffff', 0.08), { y: 0.41, z: -0.4 }), box(0.46, 0.04, 0.4, '#3c4046', { y: 0.52, z: -0.4 }));
  for (const x of [-0.11, 0.11]) k.g(box(0.08, 0.05, 0.012, SWATCH.glow, { x, y: 0.43, z: -0.214 }));
  k.m(prism([[-0.27, 0], [0.27, 0], [0.2, 0.13], [-0.2, 0.13]], 0.36, tc.main, { y: 0.6, z: -0.34 }), box(0.41, 0.02, 0.37, tc.main, { y: 0.735, z: -0.34 }), box(0.09, 0.024, 0.375, tc.light, { y: 0.736, z: -0.34 }));
  for (const s of [1, -1]) for (const z of [-0.5, -0.18]) k.m(cyl(0.014, 0.014, 0.12, 4, SWATCH.woodDark, { x: 0.22 * s, y: 0.57, z }));
  for (const s of [1, -1]) {
    k.x(cyl(0.075, 0.09, 0.62, 8, '#4a4541', { x: 0.13 * s, y: 0.65, z: -0.68 }), cyl(0.1, 0.085, 0.07, 8, RUST, { x: 0.13 * s, y: 0.97, z: -0.68 }));
    k.g(cyl(0.07, 0.07, 0.012, 8, '#ff7a1e', { x: 0.13 * s, y: 1.0, z: -0.68 }));
    k.x(cyl(0.097, 0.097, 0.03, 8, SWATCH.ironDark, { x: 0.13 * s, y: 0.7, z: -0.68 }));
  }
  // Spikes and team plates along the sides, a banner at the stern.
  for (const s of [1, -1]) {
    for (const z of [-0.72, 0.14, 0.36, 0.56]) k.x(cone(0.03, 0.15, 4, SWATCH.iron, { x: (z > 0.5 ? 0.33 : 0.385) * s, y: 0.38, z, rz: -1.0 * s }));
    k.m(box(0.02, 0.15, 0.24, tc.main, { x: 0.375 * s, y: 0.2, z: 0.22 }), box(0.024, 0.035, 0.24, tc.light, { x: 0.375 * s, y: 0.2, z: 0.22 }));
  }
  k.m(rod([0, 0.3, -0.86], [0, 1.3, -0.95], 0.026, 0.016, 5, SWATCH.woodDark), strut([-0.2, 1.24, -0.93], [0.2, 1.24, -0.93], 0.02, 0.02, SWATCH.wood));
  k.on('flag').m(polys([[tc.main, [-0.18, 1.24, -0.945], [-0.18, 0.78, -0.96], [-0.06, 0.86, -0.96], [0.02, 0.74, -0.96], [0.1, 0.84, -0.96], [0.18, 0.76, -0.96], [0.18, 1.24, -0.945]], [CANVAS, [-0.08, 1.14, -0.952], [0, 0.92, -0.962], [0.08, 1.14, -0.952]]], true), polys([[CANVAS, [-0.08, 1.14, -0.938], [0, 0.92, -0.95], [0.08, 1.14, -0.938]]], true));
  // The great guns, three in a row on a turntable.
  k.on('guns');
  k.x(cyl(0.25, 0.28, 0.1, 10, '#4a5057', { y: 0.37, z: 0.2 }), box(0.42, 0.15, 0.26, IRON, { y: 0.47, z: 0.16 }));
  k.m(box(0.44, 0.03, 0.28, tc.main, { y: 0.555, z: 0.16 }), box(0.1, 0.035, 0.285, tc.light, { y: 0.555, z: 0.16 }));
  for (const x of [-0.14, 0, 0.14]) k.x(cyl(0.05, 0.062, 0.44, 8, '#34383d', { x, y: 0.53, z: 0.45, rx: HALF_PI - 0.2 }), cyl(0.066, 0.06, 0.06, 8, SWATCH.iron, { x, y: 0.574, z: 0.665, rx: HALF_PI - 0.2 }));
  k.on('wheels');
  for (const s of [1, -1]) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      k.m(box(0.13, 0.02, 0.1, i % 2 ? SWATCH.wood : SWATCH.woodDark, { x: 0.46 * s, y: 0.12 + Math.cos(a) * 0.2, z: -0.12 + Math.sin(a) * 0.2, rx: a }));
    }
    for (const x of [0.41, 0.53]) k.x(cyl(0.17, 0.17, 0.018, 8, '#4a5057', { x: x * s, y: 0.12, z: -0.12, rz: HALF_PI }));
  }
  k.on('hull');
  for (const s of [1, -1]) k.x(prism([[-0.27, 0], [0.27, 0], [0.2, 0.16], [0, 0.23], [-0.2, 0.16]], 0.17, RUST, { x: 0.46 * s, y: 0.21, z: -0.12, ry: HALF_PI }));
}

// ---- how they move ---------------------------------------------------------------------

export function poseShip(P, u, st, clock, dt, layer) {
  const { b } = this;
  const w = st.walk;
  const ph = clock * this.swell + st.seed * TAU;
  // Riding the swell: up and down, side to side, nose up under way, leaning into turns.
  st.heel = approach(st.heel || 0, Math.max(-0.16, Math.min(0.16, (st.turn || 0) * 0.09)) * w, dt * 3);
  if (st.fired) st.kick = 1;
  st.kick = Math.max(0, (st.kick || 0) - dt * 1.6);
  const side = st.side || 1;
  const kick = Math.sin(st.kick * Math.PI) * st.kick;
  P.move(b.hull, 0, Math.sin(ph * 0.9) * 0.02 - 0.005, 0);
  P.rot(b.hull, Math.sin(ph * 0.8 + 1.3) * 0.028 - 0.03 * w, 0, Math.sin(ph) * this.roll + st.heel);
  if (this.broadside) P.rot(b.hull, 0, 0, side * 0.13 * kick);
  else P.rot(b.hull, -0.07 * kick, 0, 0);
  for (const name of ['sail', 'sailF', 'sailB']) {
    if (b[name] === undefined) continue;
    P.scale(b[name], 1, 1, 0.62 + 0.36 * w + 0.07 * Math.sin(clock * 1.9 + st.seed * 9 + b[name]));
  }
  P.rot(b.flag, 0, (0.3 * Math.sin(clock * 3.1 + st.seed * 7) + 0.12 * Math.sin(clock * 7.3)) * (this.banner ? 0.35 : 1), 0);
  if (this.banner) P.rot(b.flag, 0.12 * Math.sin(clock * 2.4 + st.seed * 5) + 0.18 * w, 0, 0);
  if (b.oil !== undefined && !(u.carry && u.carry.amount !== 0)) P.hide(b.oil);
  if (b.load0 !== undefined) {
    const n = u.cargo ? u.cargo.length : 0;
    for (let i = 0; i < 3; i++) if (n <= i * 2) P.hide(b[`load${i}`]);
  }
  if (b.ramp !== undefined) P.rot(b.ramp, -1.05, 0, 0);
  if (b.gunsL !== undefined) P.move(side > 0 ? b.gunsR : b.gunsL, side * 0.055 * kick, 0, 0);
  if (b.guns !== undefined) P.move(b.guns, 0, 0, -0.09 * kick);
  if (b.wheels !== undefined) P.rot(b.wheels, u.walkAnim * 3.2, 0, 0);
  if (b.oarsL !== undefined) {
    const s = Math.sin(u.walkAnim * 4.6);
    const c = Math.cos(u.walkAnim * 4.6);
    for (const [j, k] of [[b.oarsL, 1], [b.oarsR, -1]]) {
      P.move(j, 0, 0.02 * (1 - w), s * 0.1 * w);
      P.rot(j, 0, 0, k * (0.12 * (1 - w) + 0.13 * c * w));
    }
  }
  if (st.fired) for (const [x, y, z] of this.muzzles) layer.gunSmoke(st, this.broadside ? -side * x : x, y, z, this.broadside ? -side * HALF_PI : 0, this.calibre);
  if (this.stacks && dt > 0) {
    st.puff = (st.puff || 0) + dt * (2.5 + 5 * w);
    while (st.puff > 1) {
      st.puff--;
      for (const p of this.stacks) layer.stackSmoke(st, ...p);
    }
  }
}

/** Whether a ship lies side-on to its target, showing it all its guns. */
export function broadsideOffset(rig, u, st) {
  if (!rig.broadside || !inCombat(u)) {
    st.side = 0;
    return 0;
  }
  if (!st.side) {
    const turn = Math.sin(st.yaw - Math.atan2(u.dirX, u.dirY));
    st.side = turn >= 0 ? 1 : -1;
  }
  return st.side * HALF_PI;
}

const HULL = { name: 'hull', pivot: [0, 0, 0] };
export const FLAG = (y, z) => ({ name: 'flag', parent: 'hull', pivot: [0, y, z] });
export const SAIL = (name, z) => ({ name, parent: 'hull', pivot: [0, 0.9, z] });
export const LOADS = [0, 1, 2].map((i) => ({ name: `load${i}`, parent: 'hull', pivot: [0, 0.2, 0] }));

/** A ship: `size` is [half length, half width] at the waterline, for the foam. */
export const ship = (type, bones, opts) =>
  makeRig(type, [HULL, ...bones], { pose: poseShip, sea: true, turn: 3.2, swell: 1.25, roll: 0.05, muzzles: [], calibre: 1, optional: ['oil', 'load0', 'load1', 'load2'].filter((n) => bones.some((d) => d.name === n)), ...opts });

export const HUMAN_SHIPS = {
  tanker: ship('oil tanker', [SAIL('sail', 0.375), FLAG(1.03, 0.36), { name: 'oil', parent: 'hull', pivot: [0, 0.3, 0] }], { build: buildTanker, size: [0.64, 0.29], metrics: { height: 1.0, radius: 0.58 } }),
  transport: ship('ferry', [SAIL('sail', -0.36), FLAG(1.18, -0.36), { name: 'ramp', parent: 'hull', pivot: [0, 0.215, 0.63] }, ...LOADS], { build: buildFerry, size: [0.66, 0.33], metrics: { height: 1.05, radius: 0.62 } }),
  destroyer: ship('frigate', [SAIL('sail', -0.165), SAIL('sailF', 0.27), FLAG(1.52, -0.18), { name: 'gunsL', parent: 'hull', pivot: [0, 0.15, 0] }, { name: 'gunsR', parent: 'hull', pivot: [0, 0.15, 0] }], {
    build: buildFrigate,
    broadside: true,
    muzzles: [[0.36, 0.16, -0.28], [0.36, 0.16, -0.04], [0.36, 0.16, 0.2]],
    size: [0.7, 0.23],
    metrics: { height: 1.3, radius: 0.62 },
  }),
  battleship: ship('ship of the line', [SAIL('sail', 0.02), SAIL('sailF', 0.52), SAIL('sailB', -0.46), FLAG(1.9, 0), { name: 'gunsL', parent: 'hull', pivot: [0, 0.2, 0] }, { name: 'gunsR', parent: 'hull', pivot: [0, 0.2, 0] }], {
    build: buildLiner,
    broadside: true,
    muzzles: [[0.48, 0.16, -0.46], [0.48, 0.33, -0.13], [0.48, 0.16, 0.2], [0.45, 0.33, 0.31], [0.48, 0.16, -0.02]],
    calibre: 1.3,
    turn: 2,
    swell: 0.95,
    roll: 0.035,
    size: [0.88, 0.31],
    metrics: { height: 1.65, radius: 0.78 },
  }),
};

export const ORC_SHIPS = {
  tanker: ship('tar barge', [SAIL('sail', 0.14), FLAG(1.06, 0.12), { name: 'oil', parent: 'hull', pivot: [0, 0.3, 0] }], { build: buildTarBarge, size: [0.64, 0.31], metrics: { height: 1.0, radius: 0.58 } }),
  transport: ship('war raft', [SAIL('sail', -0.31), FLAG(1.2, -0.34), ...LOADS], { build: buildWarRaft, size: [0.68, 0.4], metrics: { height: 1.05, radius: 0.62 } }),
  destroyer: ship('longship', [{ name: 'guns', parent: 'hull', pivot: [0, 0.3, 0.46] }, SAIL('sail', 0.01), FLAG(1.28, -0.02), { name: 'oarsL', parent: 'hull', pivot: [0.2, 0.22, 0] }, { name: 'oarsR', parent: 'hull', pivot: [-0.2, 0.22, 0] }], {
    build: buildLongship,
    muzzles: [[0, 0.37, 0.72]],
    size: [0.72, 0.2],
    metrics: { height: 1.2, radius: 0.62 },
  }),
  battleship: ship('ironjaw', [{ name: 'guns', parent: 'hull', pivot: [0, 0.45, 0.2] }, { name: 'wheels', parent: 'hull', pivot: [0, 0.12, -0.12] }, { name: 'flag', parent: 'hull', pivot: [0, 1.24, -0.94] }], {
    build: buildIronjaw,
    banner: true,
    muzzles: [[-0.14, 0.62, 0.78], [0, 0.62, 0.78], [0.14, 0.62, 0.78]],
    stacks: [[0.13, 1.02, -0.68], [-0.13, 1.02, -0.68]],
    calibre: 1.4,
    turn: 1.8,
    swell: 0.85,
    roll: 0.028,
    size: [0.88, 0.38],
    metrics: { height: 1.2, radius: 0.8 },
  }),
};

// ---- foam -----------------------------------------------------------------------------

const TRAIL = 1.9; // tiles of wake at full speed

const FOAM_VERT = /* glsl */ `
attribute vec4 aShip; // half length, half width, speed 0..1, phase
attribute float aFoam; // how much of it all there is, 0..1
varying vec4 vShip;
varying float vFoam;
varying vec2 vAt;
varying vec2 vXZ;
void main() {
  vShip = aShip;
  vFoam = aFoam;
  // From just ahead of the bow back to the end of the wake.
  float z = mix( aShip.x + 0.42, -aShip.x - 0.3 - ${TRAIL.toFixed(1)} * aShip.z, uv.y );
  vAt = vec2( ( uv.x - 0.5 ) * 2.0 * ( aShip.y + 0.4 + uv.y * aShip.z * 0.75 ), z );
  vec4 wp = instanceMatrix * vec4( vAt.x, 0.0, vAt.y, 1.0 );
  vXZ = wp.xz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const FOAM_FRAG = /* glsl */ `
uniform sampler2D uSea;
uniform sampler2D uFogTex;
uniform vec2 uFogSize;
uniform float uTime;
varying vec4 vShip;
varying float vFoam;
varying vec2 vAt;
varying vec2 vXZ;
void main() {
  float hl = vShip.x;
  float hw = vShip.y;
  float speed = vShip.z;
  vec2 drift = vXZ * 0.34 + vec2( vShip.w, uTime * 0.02 );
  float web = texture2D( uSea, drift ).r;
  float cloud = texture2D( uSea, vXZ * 0.21 + vShip.w ).g;
  // Lapping at the hull, piling up at the bow when under way.
  float e = length( vAt / vec2( hw + 0.05, hl + 0.05 ) );
  float ring = smoothstep( 1.3 + 0.1 * sin( uTime * 1.7 + vShip.w * 9.0 ), 0.98, e ) * smoothstep( 0.55, 0.9, e );
  float bow = smoothstep( -hl * 0.4, hl, vAt.y );
  float foam = ring * ( 0.26 + 0.42 * web + speed * bow * ( 0.2 + 0.5 * cloud ) );
  // Two arms spreading from the bow and churned water astern.
  float back = max( 0.0, hl * 0.75 - vAt.y );
  float t = clamp( back / ( hl * 1.75 + ${TRAIL.toFixed(1)} ), 0.0, 1.0 );
  float arm = hw * 0.75 + back * 0.3;
  float d = abs( abs( vAt.x ) - arm );
  foam = max( foam, speed * smoothstep( 0.05 + 0.13 * t, 0.0, d ) * ( 1.0 - t ) * ( 1.0 - t ) * ( 0.25 + 0.9 * web + 0.5 * cloud ) * smoothstep( 0.0, 0.12, back ) );
  float astern = smoothstep( -hl * 0.7, -hl * 1.05, vAt.y );
  float churn = smoothstep( hw * 1.05 + 0.12 * t, hw * 0.35, abs( vAt.x ) ) * astern * ( 1.0 - t ) * ( 1.0 - t );
  foam = max( foam, speed * churn * smoothstep( 0.1, 0.9, web * 0.55 + cloud * 0.85 ) );
  float vis = texture2D( uFogTex, vXZ / uFogSize ).r;
  gl_FragColor = vec4( vec3( 0.88, 0.95, 0.95 ) * vis, clamp( foam, 0.0, 0.92 ) * vFoam * smoothstep( 0.4, 0.9, vis ) );
  if ( gl_FragColor.a < 0.01 ) discard;
}`;

export class ShipWater {
  constructor(ctx, max = 256) {
    const plane = new THREE.PlaneGeometry(1, 1, 1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.setIndex(plane.index);
    geo.setAttribute('position', plane.attributes.position);
    geo.setAttribute('uv', plane.attributes.uv);
    this.ships = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aShip', this.ships);
    this.much = new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aFoam', this.much);
    this.sea = { value: ctx.layers.terrain?.seaTex ?? null };
    this.material = new THREE.ShaderMaterial({
      vertexShader: FOAM_VERT,
      fragmentShader: FOAM_FRAG,
      uniforms: { uSea: this.sea, uFogTex: ctx.fog.uniforms.uFogTex, uFogSize: ctx.fog.uniforms.uFogSize, uTime: ctx.fog.uniforms.uTime },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.material, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.max = max;
    this.count = 0;
    ctx.scene.add(this.mesh);
  }

  begin() {
    this.count = 0;
  }

  /** Foam around a ship at (x, z) heading `yaw`; speed runs from 0 to 1, and so does how `much` there is. */
  add(x, z, yaw, [halfLength, halfWidth], speed, seed, much = 1) {
    if (this.count >= this.max) return;
    const i = this.count++;
    const m = this.mesh.instanceMatrix.array;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    m.set([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, WATER_LEVEL + 0.015, z, 1], i * 16);
    this.ships.setXYZW(i, halfLength, halfWidth, clamp01(speed), seed);
    this.much.setX(i, much);
  }

  commit() {
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.ships.needsUpdate = true;
    this.much.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}

