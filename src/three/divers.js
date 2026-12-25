// The boats that swim under water: a clockwork pike of riveted brass, and an
// anglerfish the size of a cart with an orc in a barrel on its back.
//
// Conventions as in ships.js: bow toward +z, y = 0 the waterline of a boat that
// has come up. `depth` in the rig is how far it goes down; UnitLayer blends
// between the two, and `deepWater` below is what lets one see it down there: the
// parts under the waterline are drawn over the sea, tinted and see-through.

import { box, cyl, cone, sphere, ico, polys, prism, torus, mix } from './geo.js';
import { SWATCH } from './palette.js';
import { approach, COL, HALF_PI, lerp, makeRig, orcFace, rod, strut, TAU } from './unit-kit.js';
import { WATER_LEVEL } from './water.js';

const BRASS = '#d9a23e';
const BRASS_DARK = '#a87428';
const COPPER = '#b9683c';
const LAMP = '#ffdf8a';

/**
 * A body lofted through rings from tail to nose, each { z, y, rx, ry }, with `n`
 * sides; paint(ring, side) picks the colour of each plate, side 0 being the spine.
 */
export function loft(rings, n, paint) {
  const at = (r, j) => {
    const a = ((j - 0.5) / n) * TAU;
    return [Math.sin(a) * r.rx, r.y + Math.cos(a) * r.ry, r.z];
  };
  const list = [];
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let j = 0; j < n; j++) list.push([paint(i, j), at(rings[i], j), at(rings[i + 1], j), at(rings[i + 1], j + 1), at(rings[i], j + 1)]);
  }
  for (const [r, back] of [[rings[0], true], [rings[rings.length - 1], false]]) {
    const pts = Array.from({ length: n }, (_, j) => at(r, j));
    list.push([paint(back ? 0 : rings.length - 2, 0), ...(back ? pts : pts.reverse())]);
  }
  return polys(list);
}

/** A flat fin in the (y, z) plane, `thick` wide, its outline given as [z, y]. */
const fin = (points, thick, color, t = {}) => prism(points.map(([z, y]) => [-z, y]), thick, color, { ...t, ry: HALF_PI });

// ---- the Brass Pike --------------------------------------------------------------------------

const PIKE = [
  { z: -0.5, y: 0.09, rx: 0.05, ry: 0.07 },
  { z: -0.38, y: 0.085, rx: 0.105, ry: 0.125 },
  { z: -0.2, y: 0.08, rx: 0.155, ry: 0.175 },
  { z: 0.02, y: 0.08, rx: 0.175, ry: 0.19 },
  { z: 0.22, y: 0.08, rx: 0.165, ry: 0.175 },
  { z: 0.38, y: 0.075, rx: 0.14, ry: 0.135 },
  { z: 0.56, y: 0.06, rx: 0.118, ry: 0.075 },
  { z: 0.7, y: 0.045, rx: 0.095, ry: 0.045 },
];

function buildPike(k, tc) {
  k.on('hull');
  k.x(loft(PIKE, 12, (i, j) => {
    const side = Math.min(j, 12 - j);
    if (side >= 5) return COPPER;
    if (side === 3 && i > 0 && i < 6) return tc.main; // a stripe down each flank
    const c = side === 0 ? BRASS_DARK : side === 4 ? mix(BRASS, COPPER, 0.5) : BRASS;
    return i % 2 ? mix(c, '#000000', 0.12) : c;
  }));
  // Seams between the plates, and their rivets.
  for (const i of [1, 2, 3, 4, 5]) {
    const r = PIKE[i];
    k.x(torus(1, 0.05, 4, 12, BRASS_DARK, { y: r.y, z: r.z, sx: r.rx * 1.01, sy: r.ry * 1.01, sz: 0.25 }));
    for (let j = 0; j < 7; j++) {
      const a = ((j - 3) / 7) * 3.6;
      k.x(ico(0.015, 0, '#f2cf7a', { x: Math.sin(a) * r.rx * 1.03, y: r.y + Math.cos(a) * r.ry * 1.03, z: r.z + 0.035 }));
    }
  }
  // Portholes amidships, and one big one on each side of the head for an eye.
  for (const s of [1, -1]) {
    for (const [z, x] of [[-0.09, 0.166], [0.06, 0.175], [0.19, 0.168]]) {
      k.x(cyl(0.052, 0.052, 0.03, 9, BRASS_DARK, { x: (x - 0.012) * s, y: 0.155, z, rz: HALF_PI }));
      k.g(cyl(0.036, 0.036, 0.036, 9, LAMP, { x: (x - 0.01) * s, y: 0.155, z, rz: HALF_PI }));
    }
    const eye = (r, h, x, color) => cyl(r, r, h, 10, color, { x: x * s, y: 0.137, z: 0.4 + (x - 0.118) * 2, rz: HALF_PI, ry: 0.22 * s });
    k.x(eye(0.074, 0.05, 0.118, BRASS)).g(eye(0.052, 0.056, 0.121, LAMP)).m(eye(0.022, 0.062, 0.124, '#1c1713'));
    // A lid over it gives the pike its frown.
    k.x(box(0.06, 0.026, 0.17, BRASS_DARK, { x: 0.128 * s, y: 0.2, z: 0.405, rx: 0.32, rz: -0.35 * s }));
  }
  // Long flat jaws with a torpedo tube between them.
  k.m(cyl(0.05, 0.05, 0.05, 10, '#15110e', { y: 0.03, z: 0.7, rx: HALF_PI }));
  k.x(torus(0.055, 0.016, 5, 10, SWATCH.iron, { y: 0.03, z: 0.715 }));
  for (let i = 0; i < 4; i++) for (const s of [1, -1]) k.m(cone(0.013, 0.05, 4, COL.tusk, { x: (0.112 - i * 0.004) * s, y: 0.02, z: 0.47 + i * 0.066, rx: Math.PI }));
  k.on('jaw').x(loft([{ z: 0.4, y: -0.045, rx: 0.11, ry: 0.05 }, { z: 0.58, y: -0.03, rx: 0.1, ry: 0.036 }, { z: 0.76, y: -0.012, rx: 0.07, ry: 0.024 }], 8, (i, j) => (j < 2 || j === 7 ? '#5c3422' : COPPER)));
  for (let i = 0; i < 3; i++) for (const s of [1, -1]) k.m(cone(0.012, 0.045, 4, COL.tusk, { x: (0.092 - i * 0.008) * s, y: 0.015, z: 0.55 + i * 0.075 }));

  // The hatch, with its wheel.
  k.on('hull');
  k.x(cyl(0.085, 0.1, 0.1, 10, BRASS, { y: 0.29, z: 0.12 }), cyl(0.094, 0.094, 0.022, 10, tc.main, { y: 0.31, z: 0.12 }), sphere(0.084, 10, 4, BRASS_DARK, { y: 0.335, z: 0.12, sy: 0.5 }));
  k.x(torus(0.036, 0.009, 4, 8, SWATCH.iron, { y: 0.388, z: 0.12, rx: HALF_PI }));
  k.on('scope');
  k.x(cyl(0.021, 0.021, 0.36, 7, SWATCH.iron, { x: 0.055, y: 0.42, z: 0.03 }), cyl(0.029, 0.029, 0.026, 7, tc.main, { x: 0.055, y: 0.53, z: 0.03 }), cyl(0.03, 0.03, 0.1, 7, BRASS, { x: 0.055, y: 0.605, z: 0.05, rx: HALF_PI }));
  k.g(cyl(0.021, 0.021, 0.012, 7, '#bff0ff', { x: 0.055, y: 0.605, z: 0.105, rx: HALF_PI }));

  // Wound up from the outside.
  k.on('key');
  k.x(cyl(0.02, 0.02, 0.12, 6, SWATCH.iron, { y: 0.29, z: -0.13 }), cyl(0.03, 0.03, 0.03, 6, BRASS_DARK, { y: 0.345, z: -0.13 }));
  for (const s of [1, -1]) k.x(torus(0.052, 0.018, 5, 9, SWATCH.steel, { x: 0.062 * s, y: 0.365, z: -0.13 }));

  // Fins in the team's colour, set far back like a pike's.
  k.on('hull');
  k.m(fin([[-0.24, 0], [-0.4, 0], [-0.46, 0.15], [-0.36, 0.13]], 0.022, tc.main, { y: 0.19 }), fin([[-0.27, 0.01], [-0.3, 0.01], [-0.41, 0.14], [-0.385, 0.14]], 0.028, tc.light, { y: 0.19 }));
  for (const s of [1, -1]) {
    k.on(s > 0 ? 'finL' : 'finR');
    k.m(polys([[tc.main, [0.13 * s, 0.03, 0.23], [0.3 * s, 0.03, 0.12], [0.29 * s, 0.03, 0.04], [0.13 * s, 0.03, 0.11]]], true));
    k.x(strut([0.14 * s, 0.03, 0.2], [0.3 * s, 0.03, 0.1], 0.02, 0.03, BRASS));
  }
  k.on('tail');
  k.m(fin([[-0.48, 0.05], [-0.72, 0.24], [-0.655, 0.02], [-0.72, -0.15], [-0.48, -0.03]], 0.024, tc.main, { y: 0.08 }));
  k.x(cyl(0.055, 0.04, 0.09, 8, BRASS_DARK, { y: 0.09, z: -0.53, rx: HALF_PI }));
  for (const [y, z] of [[0.2, -0.64], [0.08, -0.6], [-0.03, -0.64]]) k.x(strut([0, 0.09, -0.52], [0, y, z], 0.034, 0.016, BRASS));
  k.on('prop');
  k.x(cone(0.03, 0.08, 6, SWATCH.iron, { y: 0.09, z: -0.72, rx: -HALF_PI }));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    k.x(box(0.044, 0.15, 0.016, BRASS, { x: Math.sin(a) * 0.085, y: 0.09 + Math.cos(a) * 0.085, z: -0.71, rz: -a }));
  }
}

function posePike(P, u, st, clock, dt, layer) {
  const { b } = this;
  const w = st.walk;
  swim(P, this, u, st, clock, dt, layer);
  const beat = Math.sin(clock * lerp(2.2, 9, w) + st.seed * 9);
  P.rot(b.tail, 0, (0.1 + 0.2 * w) * beat - (st.turn || 0) * 0.12, 0);
  st.screw = (st.screw || 0) + dt * lerp(2, 26, w);
  P.rot(b.prop, 0, 0, st.screw);
  P.rot(b.key, 0, st.screw * 0.09 + clock * 0.4, 0);
  const row = 0.14 * Math.sin(clock * 1.9 + st.seed * 5);
  P.rot(b.finL, 0, 0, -0.16 + row);
  P.rot(b.finR, 0, 0, 0.16 - row);
  // It gapes to fire. The periscope looks about, and goes in when the boat is up.
  P.rot(b.jaw, 0.42 * st.kick + 0.03 * Math.sin(clock * 1.3), 0, 0);
  P.move(b.scope, 0, -0.16 * st.rise, 0);
  P.rot(b.scope, 0, (1 - w) * 1.1 * Math.sin(clock * 0.6 + st.seed * 11), 0);
}

// ---- the Deep Angler ------------------------------------------------------------------------------

const HIDE = '#3f7a6c';
const HIDE_DARK = '#2b514a';
const HIDE_PALE = '#93b89c';
const GUM = '#8a2f3c';
const LURE = '#b4ffc8';
const LURE_AT = [0, 0.5, 0.74];

const ANGLER = [
  { z: -0.44, y: 0.05, rx: 0.07, ry: 0.09 },
  { z: -0.32, y: 0.05, rx: 0.16, ry: 0.17 },
  { z: -0.14, y: 0.05, rx: 0.27, ry: 0.255 },
  { z: 0.08, y: 0.055, rx: 0.335, ry: 0.295 },
  { z: 0.26, y: 0.07, rx: 0.33, ry: 0.275 },
  { z: 0.4, y: 0.11, rx: 0.285, ry: 0.19 },
  { z: 0.5, y: 0.145, rx: 0.2, ry: 0.1 },
];

function buildAngler(k, tc) {
  k.on('hull');
  k.m(loft(ANGLER, 12, (i, j) => {
    const side = Math.min(j, 12 - j);
    if (i >= 4 && side >= 4) return GUM;
    const c = side >= 4 ? HIDE_PALE : side < 2 ? HIDE_DARK : HIDE;
    return (i + j) % 2 ? mix(c, '#000000', 0.1) : c;
  }));
  // Warts, and spines with skin between them down to the tail.
  for (const [x, y, z, r] of [[0.2, 0.28, 0.12, 0.034], [-0.24, 0.24, 0.02, 0.04], [0.29, 0.16, -0.02, 0.03], [-0.29, 0.13, 0.2, 0.036], [0.15, 0.24, 0.36, 0.03], [-0.18, 0.2, -0.2, 0.03], [0.2, 0.15, -0.22, 0.026]]) k.m(ico(r, 0, HIDE_PALE, { x, y, z, sy: 0.7 }));
  k.m(polys([[tc.main, [0, 0.27, -0.16], [0, 0.42, -0.28], [0, 0.27, -0.29], [0, 0.36, -0.38], [0, 0.17, -0.36], [0, 0.12, -0.42]]].map(([c, a, b1, m1, b2, m2, e]) => [[c, a, m1, b1], [c, m1, m2, b2], [c, a, e, m1], [c, m1, e, m2]]).flat(), true));
  for (const [y0, z0, y, z] of [[0.24, -0.16, 0.43, -0.28], [0.19, -0.27, 0.37, -0.385]]) k.m(rod([0, y0, z0], [0, y, z], 0.018, 0.008, 4, HIDE_DARK));
  // Bulging angry eyes under heavy lids.
  for (const s of [1, -1]) {
    k.m(sphere(0.082, 8, 6, HIDE_DARK, { x: 0.2 * s, y: 0.235, z: 0.325 }));
    k.g(sphere(0.068, 8, 6, '#ffcf3f', { x: 0.208 * s, y: 0.256, z: 0.356 }));
    k.m(ico(0.026, 0, '#150f0c', { x: 0.212 * s, y: 0.292, z: 0.408 }), box(0.14, 0.028, 0.1, HIDE_DARK, { x: 0.198 * s, y: 0.32, z: 0.325, rz: 0.42 * s, rx: 0.1 }));
    // Teeth from above, all sizes.
    for (const [x, z, h] of [[0.05, 0.5, 0.11], [0.12, 0.485, 0.16], [0.19, 0.44, 0.1], [0.24, 0.37, 0.15]]) k.m(cone(0.022, h, 4, COL.tusk, { x: x * s, y: 0.085 - h * 0.35, z, rx: Math.PI - 0.12 }));
  }
  // The lower jaw sticks out like a drawer nobody can shut.
  k.on('jaw');
  k.m(loft([{ z: 0.02, y: -0.12, rx: 0.27, ry: 0.13 }, { z: 0.3, y: -0.1, rx: 0.33, ry: 0.115 }, { z: 0.48, y: -0.07, rx: 0.28, ry: 0.09 }, { z: 0.6, y: -0.035, rx: 0.16, ry: 0.055 }], 10, (i, j) => (j < 2 || j > 8 ? GUM : j === 2 || j === 8 ? HIDE : HIDE_PALE)));
  for (const s of [1, -1]) for (const [x, y, z, h] of [[0.045, 0.02, 0.6, 0.15], [0.115, 0.015, 0.565, 0.21], [0.185, 0.0, 0.52, 0.13], [0.245, -0.01, 0.44, 0.19], [0.28, -0.015, 0.34, 0.12]]) k.m(cone(0.025, h, 4, x < 0.1 ? COL.tusk : COL.horn, { x: x * s, y: y + h * 0.4, z, rx: 0.14, rz: 0.12 * s }));

  // The lure on its stalk.
  k.on('lure');
  k.m(rod([0, 0.29, 0.3], [0, 0.5, 0.33], 0.026, 0.02, 5, HIDE_DARK), rod([0, 0.5, 0.33], [0, 0.61, 0.48], 0.02, 0.016, 5, HIDE), rod([0, 0.61, 0.48], [0, 0.585, 0.66], 0.016, 0.012, 5, HIDE), rod([0, 0.585, 0.66], LURE_AT, 0.012, 0.02, 5, HIDE_PALE));
  k.g(ico(0.068, 1, LURE, { x: LURE_AT[0], y: LURE_AT[1], z: LURE_AT[2] }));
  k.m(cone(0.03, 0.05, 5, HIDE_PALE, { x: LURE_AT[0], y: LURE_AT[1] + 0.07, z: LURE_AT[2] }));

  // Saddle, reins and the air barrel with the pilot in it.
  k.on('hull');
  k.m(cyl(0.21, 0.27, 0.06, 10, tc.main, { y: 0.335, sx: 1.1 }), cyl(0.274, 0.28, 0.022, 10, tc.light, { y: 0.31, sx: 1.1 }));
  for (const s of [1, -1]) {
    k.m(box(0.02, 0.24, 0.26, tc.main, { x: 0.325 * s, y: 0.215, rz: 0.26 * s }), box(0.026, 0.035, 0.27, tc.light, { x: 0.35 * s, y: 0.105, rz: 0.26 * s }));
    k.m(rod([0.12 * s, 0.44, 0.13], [0.265 * s, 0.13, 0.42], 0.013, 0.013, 4, SWATCH.leather));
    k.x(torus(0.04, 0.011, 4, 8, SWATCH.iron, { x: 0.28 * s, y: 0.1, z: 0.43, ry: HALF_PI }));
  }
  const wood = [SWATCH.wood, mix(SWATCH.wood, SWATCH.woodDark, 0.5)];
  k.m(loft([0, 0.1, 0.24, 0.36].map((z, i) => ({ z, y: 0, rx: [0.145, 0.172, 0.172, 0.145][i], ry: [0.145, 0.172, 0.172, 0.145][i] })), 12, (i, j) => wood[j % 2]).rotateX(-HALF_PI).translate(0, 0.35, -0.02));
  for (const y of [0.41, 0.65]) k.x(cyl(0.166, 0.166, 0.034, 12, SWATCH.ironDark, { y, z: -0.02 }));
  k.m(cyl(0.178, 0.178, 0.06, 12, tc.main, { y: 0.47, z: -0.02 }), cyl(0.132, 0.132, 0.02, 12, SWATCH.woodDark, { y: 0.715, z: -0.02 }));
  // The porthole, and who is behind it.
  k.x(torus(0.088, 0.022, 5, 12, SWATCH.goldDark, { y: 0.575, z: 0.15, rx: -0.06 }));
  k.g(cyl(0.08, 0.08, 0.02, 12, '#a7dfe0', { y: 0.575, z: 0.135, rx: HALF_PI - 0.06 }));
  k.local({ y: 0.575, z: 0.112, s: 0.62 }, () => orcFace(k, 0, 0, COL.orc, COL.orcDark, { r: 0.115 }));
  // A snorkel with a cap that never quite fits.
  k.on('scope');
  k.x(cyl(0.028, 0.032, 0.22, 7, SWATCH.iron, { x: -0.06, y: 0.8, z: -0.07 }), rod([-0.06, 0.9, -0.07], [-0.06, 0.93, 0.01], 0.03, 0.036, 7, SWATCH.iron), cyl(0.044, 0.044, 0.022, 7, tc.main, { x: -0.06, y: 0.93, z: 0.02, rx: 1.15 }));

  for (const s of [1, -1]) {
    k.on(s > 0 ? 'finL' : 'finR');
    const at = (x, z) => [(0.29 + x) * s, 0.02, z];
    const pts = [at(0, 0.12), at(0.17, 0.1), at(0.25, 0), at(0.18, -0.09), at(0, -0.06)];
    k.m(polys([[tc.main, ...pts]], true));
    for (const [x, z] of [[0.18, 0.09], [0.25, 0], [0.18, -0.08]]) k.m(rod(at(0, 0.03), at(x, z), 0.017, 0.01, 4, HIDE_DARK));
  }
  k.on('tail');
  k.m(rod([0, 0.05, -0.4], [0, 0.07, -0.54], 0.075, 0.05, 6, HIDE));
  k.m(polys([[tc.main, [0, 0.1, -0.5], [0, 0.29, -0.7], [0, 0.09, -0.65], [0, 0.02, -0.5]], [tc.main, [0, 0.1, -0.5], [0, 0.09, -0.65], [0, -0.12, -0.7], [0, 0.02, -0.5]]], true));
  for (const [y, z] of [[0.28, -0.7], [0.18, -0.67], [0, -0.68], [-0.11, -0.7]]) k.m(rod([0, 0.06, -0.5], [0, y, z], 0.017, 0.009, 4, HIDE_DARK));
}

function poseAngler(P, u, st, clock, dt, layer) {
  const { b } = this;
  const w = st.walk;
  swim(P, this, u, st, clock, dt, layer);
  const beat = Math.sin(clock * lerp(1.8, 6.5, w) + st.seed * 9);
  P.rot(b.tail, 0, (0.16 + 0.3 * w) * beat - (st.turn || 0) * 0.15, 0);
  P.rot(b.hull, 0, -0.05 * w * beat, 0);
  const flap = Math.sin(clock * lerp(2, 5, w) + st.seed * 4);
  P.rot(b.finL, 0, 0.3 * w, -0.12 + 0.3 * flap);
  P.rot(b.finR, 0, -0.3 * w, 0.12 - 0.3 * flap);
  P.rot(b.lure, 0.09 * Math.sin(clock * 1.7 + st.seed * 6) - 0.2 * w - 0.35 * st.kick, 0, 0.16 * Math.sin(clock * 1.25 + st.seed * 3));
  // It breathes through its teeth, and opens wide to spit.
  P.rot(b.jaw, 0.06 + 0.05 * Math.sin(clock * 1.5 + st.seed * 8) + 0.5 * st.kick, 0, 0);
  P.move(b.scope, 0, -0.07 * st.rise, 0);
  if (dt > 0 && Math.random() < dt * 7) layer.motes(st, LURE_AT[0], LURE_AT[1] + 0.02, LURE_AT[2], 0.5, 1, 0.65);
}

/** Riding the swell, or drifting under it; nose up on the way to the surface and down on the way back. */
export function swim(P, rig, u, st, clock, dt, layer) {
  const { b } = rig;
  const w = st.walk;
  const up = st.rise;
  const ph = clock * 1.25 + st.seed * TAU;
  st.heel = approach(st.heel || 0, Math.max(-0.2, Math.min(0.2, (st.turn || 0) * 0.12)) * w, dt * 3);
  if (st.fired) st.kick = 1;
  st.kick = Math.max(0, (st.kick || 0) - dt * 1.6);
  P.move(b.hull, 0, Math.sin(ph * 0.9) * lerp(0.03, 0.02, up), -0.07 * Math.sin(st.kick * Math.PI) * st.kick);
  P.rot(b.hull, Math.sin(ph * 0.8 + 1.3) * 0.03 - 0.03 * w * up - st.climb, 0, Math.sin(ph) * 0.045 + st.heel);
  if (st.fired) layer.spout(st, 0, 0.72);
  // Air escaping: a few bubbles down there, a chain of them under way.
  if (dt > 0 && up < 0.5 && Math.random() < dt * lerp(1.2, 9, w)) layer.fizzle(st, (Math.random() - 0.5) * 0.2, -0.5 * w);
}

const HULL = { name: 'hull', pivot: [0, 0.06, 0] };
export const part = (name, pivot, parent = 'hull') => ({ name, parent, pivot });
export const diver = (type, bones, opts) => makeRig(type, [HULL, ...bones], { sea: true, turn: 3, ...opts });

export const HUMAN_DIVERS = {
  diver: diver('brass pike', [part('jaw', [0, -0.03, 0.4]), part('scope', [0.055, 0.42, 0.03]), part('key', [0, 0.36, -0.13]), part('finL', [0.14, 0.03, 0.17]), part('finR', [-0.14, 0.03, 0.17]), part('tail', [0, 0.08, -0.44]), part('prop', [0, 0.09, -0.71], 'tail')], {
    build: buildPike,
    pose: posePike,
    depth: 0.42,
    size: [0.68, 0.17],
    metrics: { height: 0.75, radius: 0.6 },
  }),
};

export const ORC_DIVERS = {
  diver: diver('deep angler', [part('jaw', [0, -0.08, 0.06]), part('lure', [0, 0.3, 0.3]), part('scope', [-0.06, 0.8, -0.07]), part('finL', [0.29, 0.02, 0.03]), part('finR', [-0.29, 0.02, 0.03]), part('tail', [0, 0.06, -0.4])], {
    build: buildAngler,
    pose: poseAngler,
    depth: 0.8,
    size: [0.62, 0.32],
    metrics: { height: 0.95, radius: 0.62 },
  }),
};

// ---- seeing under water ---------------------------------------------------------------------------------

/**
 * Makes a material with the fog patch draw what lies below `level` tinted and
 * see-through on top of the sea, which is itself all but opaque. For that the
 * depth of every vertex under water is squeezed into a thin slab `lift` above
 * the surface, keeping their order; `back` puts a pre-pass a hair behind.
 * `strong` is how much of the `tint` there is just under the surface and how
 * much more far down, `alpha` how solid it looks and what the depth takes off.
 */
export function deepWater(shader, { back = 0, level = WATER_LEVEL, lift = 0.012, tint = [0.015, 0.17, 0.33], strong = [0.42, 0.3], alpha = [0.8, 0.34] } = {}) {
  const f = (v) => `( ${v.toFixed(5)} )`;
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vBelow;').replace(
    'vFogXZ = fogWp.xz;',
    /* glsl */ `vFogXZ = fogWp.xz;
vBelow = ${f(level)} - fogWp.y;
{
  float eye = cameraPosition.y - ${f(level)};
  float under = max( 0.0, vBelow );
  float zv = mvPosition.z * ( eye + under * 0.013 - ${f(lift - back)} ) / ( eye + under );
  gl_Position.z = ( projectionMatrix[2][2] * zv + projectionMatrix[3][2] ) / ( -zv ) * gl_Position.w;
}`,
  );
  // Tinted after the light has been added up, or else polished brass turns grey instead of blue.
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBelow;').replace(
    '#include <opaque_fragment>',
    /* glsl */ `{
  float under = smoothstep( -0.008, 0.02, vBelow );
  float far = clamp( vBelow * 1.5, 0.0, 1.0 );
  outgoingLight = mix( outgoingLight, vec3( ${tint.join(', ')} ), under * ( ${strong[0].toFixed(3)} + ${strong[1].toFixed(3)} * far ) );
  diffuseColor.a = mix( 1.0, ${alpha[0].toFixed(3)} - ${alpha[1].toFixed(3)} * far, under );
}
#include <opaque_fragment>`,
  );
}
