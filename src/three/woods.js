// What grows and lies about in each season of the standard 3D style: two kinds
// of tree, a stump, a boulder and three sorts of ground clutter. foliage.js
// plants them, a tree to every tile of wood. All of them are built in here, with
// their foot at the origin, from 80 to 150 triangles for a tree.

import * as THREE from 'three';
import { box, cone, cyl, dodeca, finish, hash, ico, merge, polys } from './geo.js';
import { SWATCH } from './palette.js';

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _n = new THREE.Vector3();
const _q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

/** Repaints the faces of a finished piece that look up more than `least` (0..1). */
function capped(geo, color, least) {
  const p = geo.attributes.position;
  const c = geo.attributes.color;
  const paint = new THREE.Color(color);
  for (let i = 0; i < p.count; i += 3) {
    _a.fromBufferAttribute(p, i);
    _b.fromBufferAttribute(p, i + 1).sub(_a);
    _n.fromBufferAttribute(p, i + 2).sub(_a);
    if (_b.cross(_n).normalize().y > least) for (let k = 0; k < 3; k++) c.setXYZ(i + k, paint.r, paint.g, paint.b);
  }
  return geo;
}

/** A tapering limb from `a` to `b`, open at both ends. */
function limb(a, b, r0, r1, sides, color) {
  _a.fromArray(a);
  _b.fromArray(b).sub(_a);
  const len = _b.length();
  const g = finish(new THREE.CylinderGeometry(r1, r0, len, sides, 1, true).translate(0, len / 2, 0), color);
  return g.applyMatrix4(new THREE.Matrix4().compose(_a, _q.setFromUnitVectors(UP, _b.normalize()), new THREE.Vector3(1, 1, 1)));
}

// ---- summer ------------------------------------------------------------------

function pine() {
  return merge([
    cyl(0.07, 0.11, 0.55, 6, SWATCH.bark, { y: 0.27 }),
    cone(0.58, 0.85, 7, SWATCH.pineDark, { y: 0.78 }),
    cone(0.47, 0.75, 7, SWATCH.pine, { y: 1.18, ry: 0.4 }),
    cone(0.33, 0.62, 7, '#2f6634', { y: 1.55, ry: 0.9 }),
    cone(0.17, 0.4, 6, '#3b7a3e', { y: 1.86 }),
  ]);
}

function broadleaf() {
  return merge([
    cyl(0.08, 0.13, 0.7, 6, SWATCH.bark, { y: 0.35 }),
    cyl(0.04, 0.05, 0.35, 5, SWATCH.bark, { x: 0.12, y: 0.68, rz: -0.6 }),
    ico(0.5, 0, SWATCH.leafDark, { y: 0.98, sy: 0.85 }),
    ico(0.38, 0, SWATCH.leaf, { x: -0.22, y: 1.18, z: 0.1, ry: 0.5 }),
    ico(0.36, 0, '#4a8a32', { x: 0.2, y: 1.22, z: -0.12, ry: 1.1 }),
    ico(0.28, 0, '#5c9e3c', { x: 0.02, y: 1.42, z: 0.05, ry: 2.0 }),
  ]);
}

const stump = (bark = SWATCH.bark, top = '#c49a62') =>
  merge([
    cyl(0.13, 0.16, 0.16, 7, bark, { y: 0.08 }),
    cyl(0.12, 0.12, 0.012, 7, top, { y: 0.165 }),
    box(0.06, 0.05, 0.22, bark, { x: 0.12, y: 0.03, ry: 0.6 }),
  ]);

const tuft = (a, b, c) =>
  merge([
    cone(0.03, 0.22, 3, a, { y: 0.11, rz: 0.25 }),
    cone(0.03, 0.26, 3, b, { x: 0.04, y: 0.13, rz: -0.2 }),
    cone(0.025, 0.18, 3, c, { x: -0.04, z: 0.03, y: 0.09, rx: 0.3 }),
  ]);

function flower() {
  return merge([cyl(0.008, 0.008, 0.14, 3, '#4f8a30', { y: 0.07 }), ico(0.035, 0, '#ffffff', { y: 0.15 })]);
}

const pebble = (color = SWATCH.rock) => dodeca(0.06, color, { sy: 0.6 });

// ---- winter ------------------------------------------------------------------

const SNOW = '#e3eaf2';
const SNOW_SHADE = '#c3d0e0';

/** One tier of a fir: green needles below, a load of snow with a ragged hem above. */
function laden(r, h, y, turn, green, snow = SNOW, sides = 7) {
  const at = (i, rad, up) => {
    const a = (i / sides) * Math.PI * 2 + turn;
    return [Math.sin(a) * rad, y + up, Math.cos(a) * rad];
  };
  const faces = [];
  const hem = (i) => 0.16 + hash((i % sides) * 13 + Math.round(y * 50)) * 0.26;
  for (let i = 0; i < sides; i++) {
    const [f, g] = [hem(i), hem(i + 1)];
    const lift = 1.07; // the snow lies on the needles, so it stands out a little
    const [a, b] = [at(i, r * (1 - f) * lift, f * h), at(i + 1, r * (1 - g) * lift, g * h)];
    faces.push([green, at(i, r, 0), at(i + 1, r, 0), b, a], [i % 3 ? snow : SNOW_SHADE, a, b, [0, y + h, 0]]);
  }
  return polys(faces);
}

function fir() {
  return merge([
    cyl(0.07, 0.11, 0.5, 6, SWATCH.bark, { y: 0.2 }),
    laden(0.6, 0.85, 0.34, 0, '#1f4436'),
    laden(0.48, 0.75, 0.8, 0.4, '#27523f'),
    laden(0.34, 0.62, 1.24, 0.9, '#2f5f48'),
    laden(0.18, 0.42, 1.66, 0.2, '#38694f', SNOW, 6),
  ]);
}

/** An oak that kept some russet leaves, with snow on every bough. */
function frosted() {
  const crown = (r, color, t) => capped(ico(r, 0, color, t), SNOW, 0.42);
  return merge([
    limb([0, 0, 0], [0, 0.72, 0], 0.13, 0.08, 6, '#4a3a30'),
    limb([0.02, 0.55, 0], [0.3, 0.9, 0.1], 0.05, 0.03, 4, '#4a3a30'),
    crown(0.48, '#6a5046', { y: 0.95, sy: 0.8 }),
    crown(0.37, '#7d5a48', { x: -0.23, y: 1.16, z: 0.1, ry: 0.5 }),
    crown(0.35, '#74564a', { x: 0.21, y: 1.2, z: -0.12, ry: 1.1 }),
    crown(0.27, '#86614b', { x: 0.02, y: 1.4, z: 0.05, ry: 2.0 }),
  ]);
}

/** Snow that has slid off something, or drifted against a stone. */
const heap = () => merge([ico(0.17, 0, SNOW, { sy: 0.5, ry: 0.4 }), ico(0.1, 0, SNOW_SHADE, { x: 0.17, z: 0.05, sy: 0.5 })]);

// ---- wastes ------------------------------------------------------------------

const DEAD = '#84736a';
const DEAD_DARK = '#5f524d';
const DEAD_LIGHT = '#a8978b';

/** A dead tree, bent by the wind, with a few rags of withered leaves. */
function crooked() {
  const trunk = [[0, -0.05, 0], [0.09, 0.42, 0.04], [-0.07, 0.86, -0.02], [0.08, 1.24, 0.03]];
  const bough = (a, b, c, r) => [limb(a, b, r * 1.25, r * 0.85, 4, DEAD), limb(b, c, r * 0.85, r * 0.2, 3, DEAD_LIGHT)];
  return merge([
    limb(trunk[0], trunk[1], 0.16, 0.115, 5, DEAD_DARK),
    limb(trunk[1], trunk[2], 0.115, 0.09, 5, DEAD),
    limb(trunk[2], trunk[3], 0.09, 0.055, 5, DEAD),
    ...bough(trunk[1], [0.42, 0.72, 0.16], [0.5, 1.1, 0.02], 0.075),
    ...bough(trunk[2], [-0.4, 1.02, 0.18], [-0.44, 1.42, 0.3], 0.07),
    ...bough(trunk[2], [-0.16, 1.1, -0.36], [0.06, 1.38, -0.5], 0.06),
    ...bough(trunk[3], [0.32, 1.42, 0.22], [0.26, 1.76, 0.36], 0.05),
    ...bough(trunk[3], [-0.06, 1.56, -0.08], [-0.26, 1.82, -0.02], 0.05),
    // Roots that have come up out of the ground.
    limb([0, 0.16, 0], [0.32, -0.04, 0.18], 0.07, 0.02, 3, DEAD_DARK),
    limb([0, 0.16, 0], [-0.3, -0.04, 0.2], 0.07, 0.02, 3, DEAD_DARK),
    ico(0.33, 0, '#7c6a48', { x: -0.38, y: 1.32, z: 0.2, sy: 0.36, ry: 1.6, rx: 0.2 }),
  ]);
}

/** A mushroom as tall as a tree, and its young. */
function mushrooms() {
  const cap = (r, x, y, z, tilt, color, rim, n = 8, rings = 3) => {
    const dome = finish(new THREE.SphereGeometry(r, n, rings, 0, Math.PI * 2, 0, Math.PI * 0.5), color, {});
    const p = dome.attributes.position;
    const c = dome.attributes.color;
    const edge = new THREE.Color(rim);
    for (let i = 0; i < p.count; i++) if (p.getY(i) < r * 0.55) c.setXYZ(i, edge.r, edge.g, edge.b);
    const parts = [dome, finish(new THREE.ConeGeometry(r, r * 0.5, n, 1, true), '#8c7461', { rx: Math.PI, y: -r * 0.25 })];
    // Warts, laid flat on the dome.
    [[0.25, 0.4], [0.72, 1.7], [0.6, 3.6], [0.8, 5.2], [0.95, 0.2]].forEach(([down, a], i) => {
      const s = r * (0.17 - (i % 3) * 0.03);
      const out = new THREE.Vector3(Math.sin(down) * Math.cos(a), Math.cos(down), Math.sin(down) * Math.sin(a));
      const g = finish(new THREE.CircleGeometry(s, 5), '#e2d3ad', {});
      parts.push(g.applyMatrix4(new THREE.Matrix4().compose(out.clone().multiplyScalar(r * 0.99), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), out), new THREE.Vector3(1, 1, 1))));
    });
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, 0, -tilt)), new THREE.Vector3(1, 0.72, 1));
    return parts.map((g) => g.applyMatrix4(m));
  };
  return merge([
    limb([0, -0.05, 0], [0.05, 0.6, 0.02], 0.17, 0.11, 6, '#a8927a'),
    limb([0.05, 0.6, 0.02], [-0.02, 1.2, 0], 0.11, 0.1, 6, '#c2ad90'),
    ...cap(0.54, -0.02, 1.16, 0, 0.12, '#6f8480', '#4b5f5e'),
    limb([0.3, -0.05, 0.24], [0.36, 0.52, 0.28], 0.08, 0.06, 5, '#b39d83'),
    ...cap(0.26, 0.36, 0.48, 0.28, -0.2, '#7f8f80', '#586a60', 6, 2).slice(0, 2),
  ]);
}

/** Basalt breaks into six-sided columns. */
const basalt = () =>
  capped(merge([
    cyl(0.29, 0.31, 0.95, 6, '#474249', { y: 0.12, x: -0.12, z: -0.08 }),
    cyl(0.23, 0.25, 0.66, 6, '#3c383f', { y: 0.08, x: 0.28, z: 0.02, ry: 0.3 }),
    cyl(0.21, 0.23, 0.42, 6, '#524c52', { y: 0.05, x: 0.02, z: 0.31, ry: 0.2 }),
  ]), '#6d6468', 0.7);

const toadstool = () => merge([cyl(0.014, 0.02, 0.12, 4, '#d8c8a4', { y: 0.06 }), cone(0.075, 0.07, 6, '#ffffff', { y: 0.14 })]);

// --------------------------------------------------------------------------------

/**
 * What to plant, by season. `trees` are the two kinds; `pines` is the least and
 * the most of the first kind there may be in a clump. Clutter: `tufts` and
 * `buds` on open ground (`amount` of tiles in one), `pebbles` on dirt.
 * `tint(h1, h2, h3)` turns three numbers from 0 to 1 into a tree's shade.
 */
export const WOODS = {
  summer: {
    trees: () => [pine(), broadleaf()],
    pines: [0.35, 0.4],
    tint: (a, b, c) => {
      const t = 0.82 + a * 0.32;
      return [t * (0.95 + b * 0.1), t, t * (0.9 + c * 0.1)];
    },
    stump: () => stump(),
    boulder: () => dodeca(0.5, SWATCH.rock, { sy: 0.7 }),
    lean: 1,
    tufts: { amount: 0.55, make: () => tuft('#5f9a3a', '#4f8a30', '#6fae46') },
    buds: { amount: 0.12, under: 0.18, make: flower, size: [0.8, 0.5], colors: ['#f2e36b', '#f4f4f0', '#e88fb4', '#b98ae8', '#ef8a4a'] },
    pebble: () => pebble(),
  },
  winter: {
    trees: () => [fir(), frosted()],
    pines: [0.55, 0.4],
    tint: (a, b) => {
      const t = 0.88 + a * 0.16;
      return [t * (0.98 + b * 0.04), t, t * 1.01];
    },
    stump: () => capped(stump('#4a3a30', SNOW), SNOW, 0.8),
    boulder: () => dodeca(0.5, '#7d828c', { sy: 0.7 }),
    snow: true, // on whatever side of a rock is up
    lean: 1,
    tufts: { amount: 0.3, make: () => tuft('#a8935c', '#8c7a4c', '#bba66c') },
    buds: { amount: 0.13, under: 0.3, make: heap, size: [0.7, 1], colors: ['#ffffff', '#f2f6fb'] },
    pebble: () => pebble('#8a8f98'),
  },
  wastes: {
    trees: () => [crooked(), mushrooms()],
    pines: [0.42, 0.45],
    tint: (a, b, c) => {
      const t = 0.8 + a * 0.36;
      return [t * (0.92 + b * 0.16), t * (0.94 + c * 0.1), t * (1.06 - b * 0.16)];
    },
    stump: () => merge([stump(DEAD_DARK, '#a08a70'), cone(0.05, 0.16, 3, DEAD, { x: -0.06, y: 0.22, z: 0.03, rz: 0.2 }), cone(0.04, 0.12, 3, DEAD, { x: 0.05, y: 0.2, z: -0.05, rz: -0.3 })]),
    boulder: basalt,
    lean: 0.45, // columns stand straighter than boulders lie
    tufts: { amount: 0.34, make: () => tuft('#8d6a3e', '#6d4a30', '#a37c48') },
    buds: { amount: 0.09, under: 0.24, make: toadstool, size: [0.8, 0.9], colors: ['#c9764a', '#d9a65a', '#b0594a', '#c7bfa0'] },
    pebble: () => pebble('#5a5458'),
  },
};
