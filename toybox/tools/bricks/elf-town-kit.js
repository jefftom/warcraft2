// Pieces the elves build with, for elf-town.js and elf-harbour.js: moulded leaves
// and petals, bent branches, fluted trunks, round windows, lanterns, blossoms.
// All of it is as glossy as the bricks it stands on. An elf building has more
// team colour, stone and lamplight than any tree, so nobody tries to chop it.

import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash } from '../../../src/three/geo.js';
import { BRICK_COLORS as C, PLATE, cyl, merge, part, rbox, sphere, stud } from './kit.js';

export const ELF = {
  wood: '#8d6436',
  woodDark: '#5c452c',
  woodLight: '#b1854a',
  moss: '#6f9a45',
  leaf: '#9cc45a',
  cream: '#f2e8cf',
  silver: '#c9d3d6',
  pink: '#e89aa5',
  violet: '#9a78c8',
  stone: '#b3ae9f',
  stoneDark: '#868377',
  // Lamplight. The first is what bloom turns into the warm yellow of the others' lamps.
  amber: '#ffa62b',
  pale: '#ffdc8c',
};

const TURN = Math.PI * 2;
const V = (p) => new THREE.Vector3(...p);

/** Pieces made in front of the middle, turned `a` round it and moved to (cx, cz). */
export const around = (a, cx, cz, ...geos) => merge(geos).rotateY(a).translate(cx, 0, cz);

/** A smooth sheet of nu x nv faces through `at(u, v)`, with u and v from 0 to 1. */
function sheet(at, nu, nv, flip = false) {
  const pos = [];
  const index = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) pos.push(...at(i / nu, j / nv));
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j;
      const b = a + nv + 1;
      index.push(...(flip ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g.toNonIndexed();
}

// Half the width of a leaf at u, from its stalk (0) to its tip (1), as a share of the widest.
const OUTLINES = {
  leaf: (u) => Math.sin(Math.PI * u ** 0.72) ** 0.92,
  petal: (u) => (u < 0.68 ? 0.3 + 0.7 * Math.sin((Math.PI / 2) * (u / 0.68)) : Math.sqrt(Math.max(0, 1 - ((u - 0.68) / 0.32) ** 2.2))),
};

/** The middle of a leaf at u, as [height, distance, slope]. It bends evenly, so it is an arc. */
const spine = (L, pitch, curl) => (u) => {
  const turn = pitch + curl * u;
  if (Math.abs(curl) < 1e-4) return [Math.sin(pitch) * L * u, Math.cos(pitch) * L * u, turn];
  return [(L / curl) * (Math.cos(pitch) - Math.cos(turn)), (L / curl) * (Math.sin(turn) - Math.sin(pitch)), turn];
};

/**
 * A leaf `L` long and `W` wide that grows from the origin toward +Z. `pitch` is how
 * steeply it rises at the stalk, `curl` how much it bends up (or down) on the way to
 * the tip, `cup` how far its edges stand up, or hang down, for each unit of width.
 * `from` and `to` cut a piece out of it, for roofs laid in rows. `rib` is the colour
 * of the raised line down its middle.
 */
export function leaf(L, W, color, { shape = 'leaf', thick = 0.034, pitch = 0, curl = 0, cup = 0, from = 0, to = 1, rib = null, nu = 7, nv = cup ? 4 : 2 } = {}, t = {}) {
  const wide = (u) => Math.max(0.004, OUTLINES[shape](u) * (W / 2));
  const mid = spine(L, pitch, curl);
  const at = (side) => (k, v) => {
    const u = from + (to - from) * k;
    const [y, z, turn] = mid(u);
    const across = (v * 2 - 1) * wide(u);
    const up = side * thick * 0.5 + cup * (across * across) / (W / 2);
    return [across, y + Math.cos(turn) * up, z - Math.sin(turn) * up];
  };
  const top = at(1);
  const bottom = at(-1);
  const edge = (q) => (k, v) => (v ? bottom : top)(...q(k));
  const geos = [sheet(top, nu, nv), sheet(bottom, nu, nv, true), sheet(edge((k) => [k, 0]), nu, 1, true), sheet(edge((k) => [k, 1]), nu, 1)];
  if (from > 0 || shape === 'petal') geos.push(sheet(edge((k) => [0, k]), nv, 1));
  if (to < 1) geos.push(sheet(edge((k) => [1, k]), nv, 1, true));
  const out = [part(merge(geos), color)];
  if (rib) {
    const line = [];
    for (let i = 0; i <= 4; i++) line.push(top(0.02 + 0.93 * (i / 4), 0.5));
    out.push(limb(line, Math.max(0.012, W * 0.035), 0.006, rib, { segs: 5, steps: 5 }));
  }
  return part2(merge(out), t);
}

/** The midrib and `pairs` of veins on top of a big leaf made with the same numbers. */
export function veins(L, W, color, { pitch = 0, curl = 0, cup = 0, thick = 0.034 }, pairs = 5) {
  const mid = spine(L, pitch, curl);
  const on = (u, x) => {
    const [y, z] = mid(u);
    return [x, y + thick * 0.6 + (cup * x * x) / (W / 2), z];
  };
  const out = [limb([0, 0.25, 0.5, 0.75, 1].map((u) => on(u, 0)), 0.045, 0.012, color, { segs: 6, steps: 10 })];
  for (let i = 0; i < pairs; i++) {
    const from = 0.04 + (i * 0.66) / pairs;
    const to = from + 0.2 - i * 0.012;
    const reach = OUTLINES.leaf(to) * (W / 2) * 0.88;
    for (const k of [-1, 1]) out.push(limb([0, 0.35, 0.7, 1].map((q) => on(from + (to - from) * q ** 1.25, k * reach * q)), 0.024, 0.01, color, { segs: 5, steps: 5 }));
  }
  return merge(out);
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

/** Puts a finished, coloured piece somewhere, as `part` does. */
export function part2(g, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, order = 'XYZ' }) {
  return g.applyMatrix4(_m.compose(V([x, y, z]), _q.setFromEuler(_e.set(rx, ry, rz, order)), V([1, 1, 1])));
}

/** A round branch through `points` that thins from r0 to r1: roots, arches, staves. */
export function limb(points, r0, r1, color, { segs = 8, steps = 8 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(V));
  const { normals, binormals } = curve.computeFrenetFrames(steps);
  const pos = [];
  const index = [];
  const p = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    curve.getPointAt(i / steps, p);
    const r = r0 + (r1 - r0) * (i / steps);
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * TURN;
      const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
      pos.push(p.x + normals[i].x * c + binormals[i].x * s, p.y + normals[i].y * c + binormals[i].y * s, p.z + normals[i].z * c + binormals[i].z * s);
    }
  }
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * segs + j;
      const b = i * segs + ((j + 1) % segs);
      index.push(a, b, a + segs, b, b + segs, a + segs);
    }
  }
  // The thin end is closed; the thick one is always inside something.
  const last = steps * segs;
  for (let j = 1; j < segs - 1; j++) index.push(last, last + j, last + j + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return part(g, color);
}

/** One course of a trunk, fluted like bark; its base stands at `t.y`. */
export function bark(rTop, rBottom, h, color, { flutes = 14, depth = 0.05, turn = 0 } = {}, t = {}) {
  const g = new THREE.CylinderGeometry(rTop, rBottom, h, flutes * 4);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [x, z] = [pos.getX(i), pos.getZ(i)];
    const k = 1 + Math.cos((Math.atan2(x, z) + turn) * flutes) * depth;
    pos.setX(i, x * k);
    pos.setZ(i, z * k);
  }
  g.deleteAttribute('uv');
  return part(toCreasedNormals(g, 1), color, { ...t, y: (t.y || 0) + h / 2 });
}

/** A slab with a round top, standing on (x, y, z) with its back to -Z. */
export function arch(w, h, d, color, t = {}) {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(w / 2, h - w / 2);
  shape.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
  shape.lineTo(-w / 2, 0);
  return part(new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 9 }), color, t);
}

/** A five-petalled blossom lying flat at (x, y, z). */
export function blossom(x, y, z, r = 0.07, color = ELF.cream, heart = C.yellow, tilt = {}) {
  const g = new THREE.CylinderGeometry(r, r * 0.8, r * 0.36, 20);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [px, pz] = [pos.getX(i), pos.getZ(i)];
    const k = 0.74 + 0.26 * Math.abs(Math.cos(Math.atan2(px, pz) * 2.5)) ** 0.7;
    pos.setX(i, px * k);
    pos.setZ(i, pz * k);
  }
  return part2(merge([part(g, color), cyl(r * 0.3, r * 0.34, r * 0.3, 7, heart, { y: r * 0.26 })]), { x, y, z, ...tilt });
}

/** A hanging lantern: [what is lit by the sun, what shines by itself]. (x, y, z) is where it hangs from. */
export function lantern(x, y, z, k = 1, rope = 0.1) {
  const top = y - rope;
  return [
    merge([cyl(0.008, 0.008, rope, 4, ELF.woodDark, { x, y: y - rope / 2, z }), cyl(0.022 * k, 0.082 * k, 0.05 * k, 10, ELF.silver, { x, y: top - 0.02 * k, z }), cyl(0.05 * k, 0.03 * k, 0.03 * k, 8, ELF.silver, { x, y: top - 0.2 * k, z })]),
    sphere(0.074 * k, ELF.amber, { x, y: top - 0.115 * k, z, sy: 1.15 }, 10, 7),
  ];
}

/** A round window `r` wide that looks to +Z from (x, y, z): [frame, light]. */
export function porthole(x, y, z, r, frame = ELF.cream) {
  const flat = { x, y, rx: Math.PI / 2 };
  return [
    merge([cyl(r, r, 0.07, 18, frame, { ...flat, z }), cyl(r * 0.78, r * 0.78, 0.08, 16, ELF.woodDark, { ...flat, z })]),
    merge([cyl(r * 0.72, r * 0.72, 0.09, 16, ELF.amber, { ...flat, z }), ...[0, Math.PI / 2].map((rz) => cyl(r * 0.07, r * 0.07, r * 1.44, 4, ELF.woodDark, { x, y, z: z + 0.045, rz }))]),
  ];
}

/** A pennon cut like a leaf, on a pole with a silver knob. */
export function pennon(s, x, z, y, h, tc, size = 1, [cloth, rib] = [tc.main, tc.light]) {
  const [px, pz] = [s.at(x), s.at(z)];
  return s.add(
    cyl(0.017, 0.022, h, 7, ELF.woodLight, { x: px, y: y + h / 2, z: pz }),
    sphere(0.034, ELF.silver, { x: px, y: y + h, z: pz }, 8, 6),
    // It is moulded lying down, then set on edge.
    leaf(0.5 * size, 0.36 * size, cloth, { thick: 0.026, pitch: 0.16, curl: -0.6, rib, nu: 6 }).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(px, y + h - 0.19 * size, pz),
  );
}

/** A banner cut like a leaf that hangs down a wall facing +Z, from (x, y, z). */
export const leafBanner = (x, y, z, w, h, tc) =>
  merge([rbox(w * 0.9, 0.035, 0.05, ELF.woodLight, { x, y, z }, 0.01), leaf(h, w, tc.main, { thick: 0.028, rib: ELF.cream, nu: 6 }).rotateX(Math.PI / 2).translate(x, y, z + 0.01)]);

/**
 * A crown of the elves' own: a wide wreath of drooping green leaves with a great flower
 * of team-colour petals spread over it as an awning, `r` from the middle to the tips.
 * Returns the height of its heart.
 */
export function crown(s, x, y, z, r, tc, { leaves = 9, petals = 6, turn = 0, blossoms = 0 } = {}) {
  const lay = (a, up, ...geos) => s.add(merge(geos).rotateY(a).translate(x, y + up, z));
  s.add(cyl(r * 0.5, r * 0.22, 0.1, 14, ELF.moss, { x, y: y - 0.05, z }));
  for (let i = 0; i < leaves; i++) lay(((i + 0.5) / leaves) * TURN + turn, 0, leaf(r * 0.84, r * 0.62, i % 2 ? ELF.moss : ELF.leaf, { pitch: 0.12, curl: -0.6, cup: -0.16, nu: 6 }).translate(0, 0, r * 0.18));
  for (let i = 0; i < petals; i++) lay((i / petals) * TURN + turn, 0.05, leaf(r * 0.62, r * 0.6, tc.main, { shape: 'petal', pitch: 0.36, curl: -0.75, cup: 0.2, rib: tc.light }).translate(0, 0, r * 0.1));
  for (let i = 0; i < blossoms; i++) lay(((i + 0.5) / blossoms) * TURN + turn, 0.03, blossom(0, r * 0.07, r * 0.72, r * 0.1, i % 2 ? ELF.pink : ELF.cream, C.yellow, { rx: 0.3 }));
  const h = y + 0.05 + r * 0.08;
  s.add(cyl(r * 0.17, r * 0.22, PLATE, 14, ELF.cream, { x, y: h + PLATE / 2, z }), ...[0, 1, 2].map((i) => stud(ELF.cream, x + Math.sin(i * 2.1) * r * 0.09, h + PLATE, z + Math.cos(i * 2.1) * r * 0.09, 8)));
  return h + PLATE;
}

/** Posts with silver knobs and a cream rail, `r` from (cx, cz). `gate` leaves out the piece in front. */
export function railing(s, y, r, posts, cx = 0, cz = 0, gate = false) {
  const step = TURN / posts;
  for (let i = 0; i < posts; i++) {
    const a = (i + 0.5) * step;
    s.add(around(a, cx, cz, cyl(0.022, 0.024, 0.24, 6, ELF.woodDark, { y: y + 0.12, z: r }), sphere(0.034, ELF.silver, { y: y + 0.26, z: r }, 7, 5)));
    if (!gate || i < posts - 1) s.add(around(a + step / 2, cx, cz, rbox(2 * Math.sin(step / 2) * r, 0.035, 0.035, ELF.cream, { y: y + 0.19, z: r * Math.cos(step / 2) }, 0.008)));
  }
}

/**
 * A roof like a flower hung upside down: `n` petals about `r` long that fall from the
 * middle, and a curl of stalk. A list of pieces round the origin.
 */
export function bell(tc, r, n) {
  const petals = [];
  for (let i = 0; i < n; i++) petals.push(leaf(r * 1.25, (r * TURN * 0.95) / n + r * 0.16, tc.main, { shape: 'petal', pitch: -0.28, curl: -0.62, cup: -0.2, rib: tc.light, nu: 6 }).rotateY((i / n) * TURN));
  const cap = [cyl(r * 0.12, r * 0.36, r * 0.24, 10, ELF.moss, { y: r * 0.05 })];
  for (let i = 0; i < 5; i++) cap.push(leaf(r * 0.42, r * 0.22, ELF.leaf, { pitch: -0.1, curl: -0.6, nu: 4 }).translate(0, r * 0.05, 0).rotateY((i / 5) * TURN + 0.3));
  cap.push(limb([[0, 0, 0], [0, r * 0.32, 0], [r * 0.1, r * 0.55, 0], [r * 0.28, r * 0.56, 0]], r * 0.09, r * 0.05, ELF.moss, { segs: 6, steps: 5 }));
  return [...petals, merge(cap)];
}

/** Adds pairs of [solid, shining] pieces to a site and to its list of lights, turned `a` round (cx, cz). */
export const lamps = (s, glow) => (pair, a = 0, cx = 0, cz = 0) => {
  s.add(around(a, cx, cz, pair[0]));
  glow.push(around(a, cx, cz, pair[1]));
};

/** A round thistle: green scales below, a violet brush above, spines all over. Also what flies. */
export function burr(r) {
  const geos = [sphere(r * 0.72, ELF.violet, {}, 12, 8)];
  for (let i = 0; i < 26; i++) {
    const h = 1 - (2 * (i + 0.5)) / 26;
    geos.push(cyl(0.001, r * 0.11, r * 0.62, 5, i % 3 ? '#8458bb' : '#c3a2e6', { y: r * 0.84 }).rotateX(Math.acos(h)).rotateY(i * 2.39996));
  }
  return merge(geos);
}

/** A giant acorn standing on its point, `r` thick: what the slingers sling. */
export function acorn(r) {
  const cap = [sphere(r * 1.12, ELF.woodDark, { y: r * 0.42, sy: 0.62 }, 16, 9), cyl(r * 0.09, r * 0.13, r * 0.4, 7, ELF.woodDark, { y: r * 1.22, rz: 0.2 })];
  // Knobbly like a round plate with studs.
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 9 - ring * 3; i++) cap.push(sphere(r * 0.17, '#74583a', { x: Math.sin((i / (9 - ring * 3)) * TURN) * r * (1.0 - ring * 0.42), y: r * (0.72 + ring * 0.26), z: Math.cos((i / (9 - ring * 3)) * TURN) * r * (1.0 - ring * 0.42) }, 6, 4));
  return merge([sphere(r, '#a8703a', { sy: 1.12 }, 16, 11), cyl(0.004, r * 0.24, r * 0.4, 8, ELF.woodLight, { y: -r * 1.2, rx: Math.PI }), ...cap]);
}

/** What shines by itself, as one mesh that lights up when the house is done. */
export const lights = (geos) => ({ geometry: merge(geos), at: [0, 0, 0], glow: true });

/** A ring of `n` field stones round (cx, cz), `r` from the middle to theirs. */
export function stoneRing(s, cx, cz, r, y, n, size, h = 0.14) {
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TURN;
    s.add(rbox(size * (0.92 + hash(i * 7) * 0.14), h, size * 0.8, hash(i * 13 + n) < 0.35 ? ELF.stoneDark : ELF.stone, { x: cx + Math.sin(a) * r, y: y + h / 2, z: cz + Math.cos(a) * r, ry: a }, 0.03));
  }
}

/** Roots that creep out of a trunk of radius r: `list` holds [angle, how far out]. */
export function roots(s, cx, cz, r, y, list, thick = 0.13) {
  for (const [a, out] of list) {
    const at = (d, h, side = 0) => [cx + Math.sin(a + side) * d, y + h, cz + Math.cos(a + side) * d];
    s.add(limb([at(r * 0.7, thick * 5), at(r + (out - r) * 0.3, thick * 2.6), at(r + (out - r) * 0.7, thick, 0.06), at(out, thick * 0.1, -0.04)], thick, thick * 0.45, hash(a * 31) < 0.5 ? ELF.wood : ELF.woodDark, { steps: 7 }));
  }
}
