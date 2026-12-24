// The shared kit for building models: walls, roofs, windows, doors, torches,
// flags and banners. Used by buildings.js (human and neutral designs),
// orc-buildings.js, sea-buildings.js, war-buildings.js, magic-buildings.js and
// the elves' files, which have a kit of their own on top of it. A design fills a
// `Parts` with geometries in footprint-local coordinates; buildings.js merges them.

import * as THREE from 'three';
import { box, cyl, cone, ico, dodeca, prism, gable, merge, mix, hash, finish } from './geo.js';
import { SWATCH as C, teamColors } from './palette.js';

export const PT = 0.14; // plinth top: walls start here
export const TAU = Math.PI * 2;
const FACE_RY = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 };

export const GLOW = {
  win: '#ffc65a',
  flame: '#ffe08a',
  flameCore: '#ffb347',
  forge: '#ff7a1e',
  forgeHot: '#ffd36b',
  gold: '#ffd75a',
  lantern: '#ffcc66',
};

export const WALL = mix(C.stone, C.stoneLight, 0.35);
export const QUOIN = mix(C.stoneLight, C.plaster, 0.35);

// ---- geometry helpers ------------------------------------------------------

export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Point on a wall face: `a` along the wall, `o` outward from it. */
function fpos(face, x, z, a, o) {
  if (face === 'S') return [x + a, z + o];
  if (face === 'N') return [x - a, z - o];
  if (face === 'E') return [x + o, z - a];
  return [x - o, z + a];
}

/** A box on a wall face: `wa` wide along the wall, `wo` deep out of it. */
function fbox(face, x, z, a, o, wa, h, wo, color, y, t = {}) {
  const [px, pz] = fpos(face, x, z, a, o);
  const side = face === 'E' || face === 'W';
  return box(side ? wo : wa, h, side ? wa : wo, color, { ...t, x: px, y, z: pz });
}

/** Outline of an arched opening, base at y = 0. */
function archShape(w, h, n = 6) {
  const r = w / 2;
  const yc = Math.max(0.01, h - r);
  const pts = [
    [-r, 0],
    [r, 0],
  ];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI;
    pts.push([Math.cos(a) * r, yc + Math.sin(a) * r]);
  }
  return pts;
}

/** Arched slab on a wall face; base at y0. */
export function archAt(face, x, z, o, w, h, depth, color, y0) {
  const [px, pz] = fpos(face, x, z, 0, o);
  return prism(archShape(w, h), depth, color, { x: px, y: y0, z: pz, ry: FACE_RY[face] });
}

/** Square frustum: bottom wb x db, top wt x dt, height h; base at t.y. */
export function frustum(wb, db, wt, dt, h, color, t) {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const top = pos.getY(i) > 0;
    pos.setXYZ(i, pos.getX(i) * (top ? wt : wb), top ? h : 0, pos.getZ(i) * (top ? dt : db));
  }
  return finish(g, color, t);
}

/** Adds a sway weight to a finished geometry: 0 at y0, 1 at y1 (for crops). */
export function addSway(g, y0, y1, amp, dx = 1, dz = 0.35) {
  const pos = g.attributes.position;
  const a = new Float32Array(pos.count * 4);
  const l = Math.hypot(dx, dz);
  for (let i = 0; i < pos.count; i++) {
    a[i * 4] = (dx / l) * amp;
    a[i * 4 + 2] = (dz / l) * amp;
    a[i * 4 + 3] = clamp01((pos.getY(i) - y0) / (y1 - y0));
  }
  g.setAttribute('aWave', new THREE.BufferAttribute(a, 4));
  return g;
}

const _q = new THREE.Quaternion();
const _eu = new THREE.Euler();
const _dv = new THREE.Vector3();

/**
 * Turns a canonical (untransformed) cloth geometry into a waving piece:
 * weight(x, y) is 0 where it is attached and 1 at the free edge; it flutters
 * along its local z (its normal).
 */
export function clothGeo(g, color, t, amp, weight) {
  const pos = g.attributes.position;
  const a = new Float32Array(pos.count * 4);
  _eu.set(t.rx || 0, t.ry || 0, t.rz || 0);
  _q.setFromEuler(_eu);
  _dv.set(0, 0, amp).applyQuaternion(_q);
  for (let i = 0; i < pos.count; i++) {
    a[i * 4] = _dv.x;
    a[i * 4 + 1] = _dv.y;
    a[i * 4 + 2] = _dv.z;
    a[i * 4 + 3] = clamp01(weight(pos.getX(i), pos.getY(i)));
  }
  g.setAttribute('aWave', new THREE.BufferAttribute(a, 4));
  return finish(g, color, t);
}

// ---- model parts -------------------------------------------------------------

export class Parts {
  constructor(type, owner) {
    this.type = type;
    this.tc = teamColors(owner);
    this.body = [];
    this.metal = [];
    this.glow = [];
    this.cloth = [];
    this.glass = [];
    this.spin = [];
    this.spinAt = null;
    this.stroke = 0; // the spin part saws up and down by this much instead of turning
    // A part that hangs from swingAt and swings to and fro (the Tidebell's bell).
    this.swing = [];
    this.swingAt = null;
    // A gun on a turntable at gunAt, pointing to +z; muzzle is [height, distance out].
    this.gun = [];
    this.gunMetal = [];
    this.gunAt = null;
    this.muzzle = null;
    this.fx = { torches: [], chimneys: [], fires: [], glints: [], anvil: null, forge: null, saw: null, lanterns: [], entrance: null, runes: [], lamps: [], brews: [], cold: false };
    this.core = null;
    this.seed = 1;
  }

  rnd() {
    this.seed++;
    return hash(this.seed * 7919 + 101);
  }
}

/** Runs a design step as if the front of the building faced `ry`, around (x, z). Walls, lights and glass only. */
export function facing(p, x, z, ry, build) {
  const q = Object.assign(Object.create(p), { body: [], glow: [], metal: [], glass: [] });
  build(q);
  p.seed = q.seed;
  for (const list of ['body', 'glow', 'metal', 'glass']) for (const g of q[list]) p[list].push(g.rotateY(ry).translate(x, 0, z));
}

export function plinth(p, w, d, o = {}) {
  const top = o.top ?? PT;
  const depth = 0.5;
  p.body.push(box(w, top + depth, d, o.color || C.stoneDark, { y: (top - depth) / 2 }));
  p.body.push(box(w + 0.02, 0.045, d + 0.02, o.cap || mix(C.stone, C.stoneDark, 0.35), { y: top - 0.022 }));
  // Flagstones on exposed parts of the plinth top: [x0, x1, z0, z1] areas.
  for (const [ax0, ax1, az0, az1] of o.paving || []) {
    for (let zz = az0; zz < az1 - 0.05; zz += 0.2) {
      let xx = ax0 + p.rnd() * 0.12;
      while (xx < ax1 - 0.08) {
        const len = Math.min(ax1 - xx, 0.2 + p.rnd() * 0.2);
        const dz = Math.min(az1 - zz, 0.2);
        p.body.push(box(len - 0.03, 0.02, dz - 0.03, mix(C.stone, C.stoneLight, p.rnd() * 0.6), { x: xx + len / 2, y: top + 0.008, z: zz + dz / 2 }));
        xx += len;
      }
    }
  }
  if (o.rocks === false) return;
  // Footing stones where the plinth meets the ground (front and sides).
  const edges = [
    ['S', w, d / 2 - 0.03],
    ['W', d, w / 2 - 0.03],
    ['E', d, w / 2 - 0.03],
  ];
  for (const [face, len, off] of edges) {
    const n = Math.max(2, Math.round(len / 0.45));
    for (let i = 0; i < n; i++) {
      const a = -len / 2 + ((i + 0.3 + p.rnd() * 0.4) / n) * len;
      const [x, z] = fpos(face, 0, 0, a, off);
      const r = 0.05 + p.rnd() * 0.04;
      p.body.push(dodeca(r, p.rnd() > 0.5 ? C.rock : C.rockDark, { x: x * 0.985, y: 0.01, z: z * 0.985, sy: 0.7, ry: p.rnd() * 3 }));
    }
  }
}

function ashlar(p, face, u0, u1, plane, y0, y1, col, density = 0.42) {
  const rowH = 0.15;
  let row = 0;
  for (let y = y0; y + rowH * 0.85 < y1; y += rowH, row++) {
    let u = u0 + 0.05 + (row % 2) * 0.11;
    while (u < u1 - 0.12) {
      const len = 0.17 + p.rnd() * 0.17;
      const end = Math.min(u1 - 0.05, u + len);
      if (p.rnd() < density && end - u > 0.09) {
        const mid = (u + end) / 2;
        const L = end - u - 0.03;
        const shade = (p.rnd() - 0.5) * 0.24;
        if (face === 'S') p.body.push(box(L, rowH - 0.03, 0.03, col, { x: mid, y: y + rowH / 2, z: plane, shade }));
        else p.body.push(box(0.03, rowH - 0.03, L, col, { x: plane, y: y + rowH / 2, z: mid, shade }));
      }
      u = end + 0.02;
    }
  }
}

function quoins(p, corners, y0, y1) {
  for (const [cx, cz, sx, sz] of corners) {
    let k = 0;
    for (let y = y0; y + 0.1 < y1; y += 0.14, k++) {
      const shade = (p.rnd() - 0.5) * 0.14;
      if (k % 2) p.body.push(box(0.2, 0.115, 0.1, QUOIN, { x: cx - sx * 0.085, y: y + 0.06, z: cz - sz * 0.035, shade }));
      else p.body.push(box(0.1, 0.115, 0.2, QUOIN, { x: cx - sx * 0.035, y: y + 0.06, z: cz - sz * 0.085, shade }));
    }
  }
}

/** Stone walls of a rectangular block, with base course, cornice, quoins and masonry. */
export function stoneWalls(p, x0, x1, z0, z1, y0, y1, o = {}) {
  const w = x1 - x0;
  const d = z1 - z0;
  const h = y1 - y0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const col = o.color || WALL;
  p.body.push(box(w, h, d, col, { x: cx, y: y0 + h / 2, z: cz }));
  if (!o.noBase) p.body.push(box(w + 0.04, 0.1, d + 0.04, C.stoneDark, { x: cx, y: y0 + 0.05, z: cz }));
  if (!o.noTop) p.body.push(box(w + 0.06, 0.065, d + 0.06, C.stoneLight, { x: cx, y: y1 - 0.032, z: cz, shade: -0.04 }));
  if (!o.noQuoins) {
    const cs = [
      [x0, z1, -1, 1],
      [x1, z1, 1, 1],
    ];
    if (!o.frontQuoins) cs.push([x0, z0, -1, -1], [x1, z0, 1, -1]);
    quoins(p, cs, y0 + (o.noBase ? 0 : 0.1), y1 - 0.065);
  }
  const ya = y0 + (o.noBase ? 0.02 : 0.11);
  const yb = y1 - 0.07;
  const dens = o.density ?? 0.42;
  if (o.faces !== false) {
    const faces = o.faces || 'SWE';
    if (faces.includes('S')) ashlar(p, 'S', x0 + 0.1, x1 - 0.1, z1, ya, yb, col, dens);
    if (faces.includes('W')) ashlar(p, 'W', z0 + 0.1, z1 - 0.1, x0, ya, yb, col, dens);
    if (faces.includes('E')) ashlar(p, 'E', z0 + 0.1, z1 - 0.1, x1, ya, yb, col, dens);
  }
}

function framing(p, face, u0, u1, plane, y0, y1, beam, braces) {
  const n = Math.max(1, Math.round((u1 - u0) / 0.42));
  const at = (u, o, wa, h, wo, y, t) => (face === 'S' ? box(wa, h, wo, beam, { ...t, x: u, y, z: plane + o }) : box(wo, h, wa, beam, { ...t, x: plane + (face === 'E' ? o : -o), y, z: u }));
  for (let i = 0; i <= n; i++) {
    const u = u0 + ((u1 - u0) * i) / n;
    p.body.push(at(u, 0.008, 0.055, y1 - y0, 0.03, (y0 + y1) / 2));
  }
  if (!braces) return;
  const step = (u1 - u0) / n;
  for (const i of n > 1 ? [0, n - 1] : [0]) {
    const ua = u0 + step * i;
    const len = Math.hypot(step, y1 - y0);
    const ang = Math.atan2(y1 - y0, step) * (i === 0 ? 1 : -1);
    const mid = ua + step / 2;
    if (face === 'S') p.body.push(box(len - 0.02, 0.045, 0.026, beam, { x: mid, y: (y0 + y1) / 2, z: plane + 0.008, rz: ang }));
    else p.body.push(box(0.026, 0.045, len - 0.02, beam, { x: plane + (face === 'E' ? 0.008 : -0.008), y: (y0 + y1) / 2, z: mid, rx: face === 'E' ? ang : -ang }));
  }
}

/** Timber-framed plaster walls. */
export function timberWalls(p, x0, x1, z0, z1, y0, y1, o = {}) {
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const beam = o.beam || C.woodDark;
  p.body.push(box(w, y1 - y0, d, o.fill || C.plaster, { x: cx, y: (y0 + y1) / 2, z: cz }));
  p.body.push(box(w + 0.035, 0.065, d + 0.035, beam, { x: cx, y: y0 + 0.032, z: cz }));
  p.body.push(box(w + 0.035, 0.06, d + 0.035, beam, { x: cx, y: y1 - 0.03, z: cz }));
  if (o.mid) p.body.push(box(w + 0.03, 0.045, d + 0.03, beam, { x: cx, y: o.mid, z: cz }));
  framing(p, 'S', x0, x1, z1, y0, y1, beam, o.braces !== false);
  framing(p, 'W', z0, z1, x0, y0, y1, beam, o.braces !== false);
  framing(p, 'E', z0, z1, x1, y0, y1, beam, o.braces !== false);
}

/** Plank walls with alternating boards (lumber mill). */
export function plankWalls(p, x0, x1, z0, z1, y0, y1) {
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const h = y1 - y0;
  p.body.push(box(w, h, d, C.woodLight, { x: cx, y: y0 + h / 2, z: cz, shade: -0.06 }));
  const boards = (face, u0, u1, plane) => {
    let k = 0;
    for (let u = u0 + 0.06; u < u1 - 0.05; u += 0.13, k++) {
      if (k % 2) continue;
      const shade = (p.rnd() - 0.5) * 0.16;
      if (face === 'S') p.body.push(box(0.11, h - 0.04, 0.02, C.woodLight, { x: u, y: y0 + h / 2, z: plane + 0.004, shade }));
      else p.body.push(box(0.02, h - 0.04, 0.11, C.woodLight, { x: plane + (face === 'E' ? 0.004 : -0.004), y: y0 + h / 2, z: u, shade }));
    }
  };
  boards('S', x0, x1, z1);
  boards('W', z0, z1, x0);
  boards('E', z0, z1, x1);
  for (const [x, z] of [
    [x0, z1],
    [x1, z1],
    [x0, z0],
    [x1, z0],
  ]) {
    p.body.push(box(0.09, h + 0.02, 0.09, C.woodDark, { x, y: y0 + h / 2, z }));
  }
  p.body.push(box(w + 0.05, 0.07, d + 0.05, C.woodDark, { x: cx, y: y0 + 0.035, z: cz }));
  p.body.push(box(w + 0.05, 0.06, d + 0.05, C.woodDark, { x: cx, y: y1 - 0.03, z: cz }));
  p.body.push(box(w + 0.03, 0.045, d + 0.03, C.woodDark, { x: cx, y: y0 + h * 0.55, z: cz }));
}

/** Gabled roof with shingle courses. Ridge along local X; base at y; rotated by ry. */
export function gableRoof(p, o) {
  const { x = 0, y = 0, z = 0, w, d, h, color, ry = 0, rows = 4, oh = 0.1, end = C.stone, trim = C.woodDark, t = 0.045, list = p.body } = o;
  const alt = o.alt || mix(color, '#000000', 0.2);
  const g = [];
  const a = Math.atan2(h, d / 2);
  const L = Math.hypot(h, d / 2);
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  g.push(gable(Math.max(0.05, w - oh * 2), d - 0.08, h - 0.04, end));
  for (const side of [1, -1]) {
    for (let i = 0; i < rows; i++) {
      const s0 = (i / rows) * L;
      const s1 = ((i + 1) / rows) * L;
      const len = s1 - s0 + 0.07;
      const s = (s0 + s1) / 2;
      const off = t / 2 + 0.004 + (rows - i) * 0.004;
      g.push(box(w, t, len, i % 2 ? alt : color, { y: s * sa + ca * off, z: side * (d / 2 - s * ca + sa * off), rx: side * (a - 0.07) }));
    }
    // Fascia along the eave.
    g.push(box(w + 0.01, 0.05, 0.035, o.fascia || mix(color, '#000000', 0.45), { y: -0.005, z: side * (d / 2 + 0.005) }));
  }
  g.push(box(w + 0.04, o.ridgeSize || 0.085, o.ridgeSize || 0.085, o.ridge || mix(color, '#000000', 0.35), { y: h + 0.015, rx: Math.PI / 4 }));
  if (trim) {
    for (const sx of [-1, 1]) {
      for (const side of [1, -1]) {
        const s = L / 2;
        const off = t + 0.02;
        g.push(box(0.05, 0.065, L + 0.03, trim, { x: sx * (w / 2 - 0.012), y: s * sa + ca * off * 0.5, z: side * (d / 2 - s * ca + sa * off * 0.5), rx: side * a }));
      }
    }
  }
  const geo = merge(g);
  if (ry) geo.rotateY(ry);
  geo.translate(x, y, z);
  list.push(geo);
}

/** Hipped roof built from overlapping courses; base w x d at y. */
export function hipRoof(p, o) {
  const { x = 0, y = 0, z = 0, w, d, h, color, rows = 4, flare = 0.055, list = p.body } = o;
  const alt = o.alt || mix(color, '#000000', 0.2);
  const m = Math.min(w, d) / 2;
  const g = [];
  g.push(frustum(w + 0.02, d + 0.02, w - 0.02, d - 0.02, 0.05, o.fascia || mix(color, '#000000', 0.45), { y: -0.03 }));
  for (let i = 0; i < rows; i++) {
    const f0 = i / rows;
    const f1 = (i + 1) / rows;
    const fl = i === 0 ? 0 : flare;
    const drop = i === 0 ? 0 : 0.02;
    g.push(frustum(w - 2 * m * f0 + 2 * fl, d - 2 * m * f0 + 2 * fl, w - 2 * m * f1, d - 2 * m * f1, h * (f1 - f0) + drop, i % 2 ? alt : color, { y: h * f0 - drop }));
  }
  if (Math.abs(w - d) > 0.02) {
    const along = w > d;
    const len = Math.abs(w - d) + 0.08;
    g.push(box(along ? len : 0.085, 0.085, along ? 0.085 : len, o.ridge || mix(color, '#000000', 0.35), { y: h + 0.005, rx: along ? Math.PI / 4 : 0, rz: along ? 0 : Math.PI / 4 }));
  }
  const geo = merge(g);
  geo.translate(x, y, z);
  list.push(geo);
}

/** Conical roof in courses; base radius r at y. */
export function coneRoof(p, o) {
  const { x = 0, y = 0, z = 0, r, h, color, rows = 3, segs = 10, flare = 0.045, list = p.body } = o;
  const alt = o.alt || mix(color, '#000000', 0.2);
  list.push(cyl(r + 0.01, r + 0.01, 0.05, segs, mix(color, '#000000', 0.45), { x, y: y - 0.005, z, ry: Math.PI / segs }));
  for (let i = 0; i < rows; i++) {
    const f0 = i / rows;
    const f1 = (i + 1) / rows;
    const fl = i === 0 ? 0 : flare;
    const drop = i === 0 ? 0 : 0.02;
    const th = h * (f1 - f0) + drop;
    list.push(cyl(r * (1 - f1), r * (1 - f0) + fl, th, segs, i % 2 ? alt : color, { x, y: y + h * f0 - drop + th / 2, z, ry: Math.PI / segs }));
  }
}

export function windowAt(p, face, x, y, z, w = 0.17, h = 0.24, o = {}) {
  const glow = o.color || GLOW.win;
  if (o.arch) {
    p.body.push(archAt(face, x, z, 0.012, w + 0.09, h + 0.075, 0.036, o.frame || C.stoneLight, y - h / 2 - 0.045));
    p.glow.push(archAt(face, x, z, 0.03, w, h, 0.03, glow, y - h / 2));
  } else {
    p.body.push(fbox(face, x, z, 0, 0.012, w + 0.075, h + 0.075, 0.036, o.frame || C.woodDark, y));
    p.glow.push(fbox(face, x, z, 0, 0.03, w, h, 0.03, glow, y));
  }
  const bar = o.bars ? C.ironDark : C.woodDark;
  if (o.bars) {
    for (const k of [-1, 0, 1]) p.body.push(fbox(face, x, z, (k * w) / 3.2, 0.05, 0.018, h, 0.016, bar, y));
  } else if (w > 0.1) {
    p.body.push(fbox(face, x, z, 0, 0.05, 0.022, h * (o.arch ? 0.95 : 1), 0.016, bar, y));
    p.body.push(fbox(face, x, z, 0, 0.05, w, 0.022, 0.016, bar, y - (o.arch ? h * 0.08 : 0)));
  }
  if (o.sill !== false) p.body.push(fbox(face, x, z, 0, 0.035, w + 0.11, 0.035, 0.07, o.sillColor || C.stoneLight, y - h / 2 - 0.045));
  if (o.shutters) {
    for (const s of [-1, 1]) p.body.push(fbox(face, x, z, s * (w / 2 + 0.075), 0.026, 0.1, h + 0.05, 0.026, o.shutters, y));
  }
}

export function doorAt(p, face, x, z, w, h, o = {}) {
  const y0 = o.y0 ?? PT;
  const col = o.color || C.woodDark;
  p.body.push(archAt(face, x, z, 0.012, w + 0.13, h + 0.075, 0.05, o.frame || C.stoneLight, y0));
  p.body.push(archAt(face, x, z, 0.032, w, h, 0.03, col, y0));
  const n = Math.max(2, Math.round(w / 0.1));
  const groove = mix(col, '#000000', 0.35);
  for (let i = 1; i < n; i++) p.body.push(fbox(face, x, z, -w / 2 + (i * w) / n, 0.05, 0.014, h - w * 0.45, 0.01, groove, y0 + (h - w * 0.45) / 2));
  for (const k of [0.25, 0.62]) p.body.push(fbox(face, x, z, 0, 0.052, w * 0.94, 0.03, 0.012, C.ironDark, y0 + h * k));
  if (o.double) p.body.push(fbox(face, x, z, 0, 0.054, 0.02, h - w * 0.3, 0.012, C.ironDark, y0 + (h - w * 0.3) / 2));
  p.body.push(fbox(face, x, z, 0.0, 0.11, w + 0.2, 0.05, 0.16, o.step || C.stoneDark, y0 + 0.002));
}

export function torchAt(p, face, x, y, z) {
  p.body.push(fbox(face, x, z, 0, 0.03, 0.06, 0.07, 0.05, C.ironDark, y - 0.06));
  const [hx, hz] = fpos(face, x, z, 0, 0.085);
  const [bx, bz] = fpos(face, x, z, 0, 0.055);
  p.body.push(cyl(0.022, 0.016, 0.2, 5, C.wood, { x: (hx + bx) / 2, y: y - 0.01, z: (hz + bz) / 2 }));
  p.body.push(cyl(0.05, 0.032, 0.05, 6, C.ironDark, { x: hx, y: y + 0.1, z: hz }));
  p.glow.push(cone(0.042, 0.13, 5, GLOW.flame, { x: hx, y: y + 0.19, z: hz }));
  p.glow.push(ico(0.045, 0, GLOW.flameCore, { x: hx, y: y + 0.14, z: hz }));
  p.fx.torches.push([hx, y + 0.2, hz]);
}

export function chimneyAt(p, x, z, y0, y1, w, d, o = {}) {
  p.body.push(box(w, y1 - y0, d, o.color || C.stone, { x, y: (y0 + y1) / 2, z }));
  p.body.push(box(w + 0.02, 0.05, d + 0.02, C.stoneDark, { x, y: y0 + (y1 - y0) * 0.45, z }));
  p.body.push(box(w + 0.07, 0.07, d + 0.07, C.stoneDark, { x, y: y1 - 0.035, z }));
  p.body.push(box(w * 0.55, 0.02, d * 0.55, '#221d18', { x, y: y1 + 0.004, z }));
  p.fx.chimneys.push([x, y1 + 0.05, z, o.heavy ? 1 : 0]);
}

/** A flag flying east from a pole whose top is at (x, yTop, z). */
export function flagAt(p, x, yTop, z, fw, fh, color, o = {}) {
  const shape = o.shape || 'swallow';
  const g = new THREE.BoxGeometry(fw, fh, 0.016, 6, 2, 1).toNonIndexed();
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) + fw / 2) / fw;
    let yy = pos.getY(i);
    if (shape === 'pennant') yy *= 1 - 0.85 * u;
    if (shape === 'swallow' && u > 0.99 && Math.abs(yy) < 1e-4) pos.setX(i, pos.getX(i) - fw * 0.3);
    pos.setY(i, yy - u * fh * 0.12);
  }
  p.cloth.push(clothGeo(g, color, { x: x + fw / 2 + 0.012, y: yTop - fh / 2 - 0.01, z }, o.amp ?? 0.09, (gx) => (gx + fw / 2) / fw));
  if (o.stripe) {
    const s = new THREE.BoxGeometry(fw * 0.98, fh * 0.22, 0.02, 6, 1, 1).toNonIndexed();
    const sp = s.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const u = (sp.getX(i) + fw / 2) / fw;
      let yy = sp.getY(i);
      if (shape === 'pennant') yy *= 1 - 0.85 * u;
      sp.setY(i, yy - u * fh * 0.12);
    }
    p.cloth.push(clothGeo(s, o.stripe, { x: x + fw / 2 + 0.012, y: yTop - fh / 2 - 0.01, z }, o.amp ?? 0.09, (gx) => (gx + fw / 2) / fw));
  }
}

/** A vertical banner hanging from a bar on a wall face (top centre at x, yTop, z). */
export function bannerAt(p, face, x, yTop, z, bw, bh, tc, o = {}) {
  const [px, pz] = fpos(face, x, z, 0, o.out ?? 0.045);
  const ry = FACE_RY[face];
  const shape = (geo, w, h, oy) => {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let yy = pos.getY(i) - h / 2 + oy;
      if (o.point !== false && Math.abs(yy + bh) < 1e-4 && Math.abs(pos.getX(i)) < 1e-4) yy -= bw * 0.4;
      pos.setY(i, yy);
    }
    return geo;
  };
  const weight = (gx, gy) => -gy / (bh + bw * 0.4);
  const amp = o.amp ?? 0.05;
  const main = shape(new THREE.BoxGeometry(bw, bh, 0.016, 2, 5, 1).toNonIndexed(), bw, bh, 0);
  p.cloth.push(clothGeo(main, tc.main, { x: px, y: yTop, z: pz, ry }, amp, weight));
  // Emblem and hem in the light team colour.
  const [ex, ez] = fpos(face, x, z, 0, (o.out ?? 0.045) + 0.011);
  const emH = bh * 0.34;
  const em = new THREE.BoxGeometry(bw * 0.5, emH, 0.012, 1, 3, 1).toNonIndexed();
  const emp = em.attributes.position;
  for (let i = 0; i < emp.count; i++) {
    const yy = emp.getY(i);
    // A diamond: narrow the top and bottom rows.
    if (Math.abs(Math.abs(yy) - emH / 2) < 1e-4) emp.setX(i, emp.getX(i) * 0.12);
    emp.setY(i, yy - bh * 0.42);
  }
  p.cloth.push(clothGeo(em, o.emblem || tc.light, { x: ex, y: yTop, z: ez, ry }, amp, weight));
  const hem = new THREE.BoxGeometry(bw, bh * 0.08, 0.012, 2, 1, 1).toNonIndexed();
  hem.translate(0, -bh * 0.08, 0);
  p.cloth.push(clothGeo(hem, o.hem || tc.dark, { x: ex, y: yTop, z: ez, ry }, amp, weight));
  // Bar and finials.
  p.body.push(fbox(face, x, z, 0, o.out ?? 0.045, bw + 0.08, 0.03, 0.03, C.woodDark, yTop + 0.01));
  for (const s of [-1, 1]) p.body.push(fbox(face, x, z, s * (bw / 2 + 0.05), o.out ?? 0.045, 0.045, 0.045, 0.045, C.gold, yTop + 0.01));
}

export function shieldShape(w, h) {
  return [
    [-w / 2, h * 0.5],
    [w / 2, h * 0.5],
    [w / 2, -h * 0.05],
    [w * 0.3, -h * 0.32],
    [0, -h * 0.5],
    [-w * 0.3, -h * 0.32],
    [-w / 2, -h * 0.05],
  ];
}
