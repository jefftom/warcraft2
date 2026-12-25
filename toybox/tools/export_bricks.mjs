// Writes the buildings of toy bricks for the game:
//
//   node toybox/tools/export_bricks.mjs                    all of them
//   node toybox/tools/export_bricks.mjs human_keep orc_    only these (a name, or how names begin)
//
// A design (tools/bricks/architecture.js) is a list of pieces in the order in which they are put
// together. Each piece is one toy brick to the game: it drops in, comes loose and flies by itself.
//
// assets/buildings/<name>.bricks, zlib-packed, little endian:
//   u32 length of the head, the head as JSON, filled up to four bytes, then the arrays it names one after another.
//   head: { bricks, height, colors: ["#rrggbb", kind]..., parts: [{ name, at, low, size, corners, faces, studs, hidden, shade, shadeFaces }] }
//   bricks: per brick f32 middle x y z, f32 half its size x y z, f32 place in the order 0..1, f32 1 if it may come loose
//   per part: u16 place x y z (from `low` to `low + size`), i8 normal x y z, u8 color, u8 shade, u8 stud, u16 brick;
//   then u32 corners of the faces one sees (those of studs last, `studs` of them), of the hidden ones,
//   and for the shadow: u16 place x y z, u16 brick, u32 corners.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import * as THREE from 'three';
import { TEAM_COLORS } from '../../src/config.js';
import { hash } from '../../src/three/geo.js';

// Colors that nothing else has, to find the team's again.
const TEAM = { main: '#ff00ff', dark: '#8000ff', light: '#ff80ff' };
const LIGHT = { main: [1, 0], dark: [0.6, 0], light: [1, 0.55] }; // how bright, and how much white is in it
Object.assign(TEAM_COLORS[0], TEAM);
const { design } = await import('./bricks/architecture.js');
const { KINDS, STUD } = await import('./bricks/kit.js');

const TYPES = ['wall', 'townhall', 'keep', 'farm', 'barracks', 'lumbermill', 'blacksmith', 'tower', 'guntower', 'shipyard', 'foundry', 'roost', 'sanctum', 'oilplatform'];
const COMMON = ['goldmine', 'belltower', 'cannon', 'oilpatch'];
const CELL = 0.05;
const REACH = 0.95; // how far away something still takes light from a corner

const srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const teamKey = {};
for (const [k, hex] of Object.entries(TEAM)) teamKey[new THREE.Color(hex).toArray().map((v) => Math.round(v * 255)).join()] = LIGHT[k];

// ---- what is solid ------------------------------------------------------------

/** Tells whether a point (in the building's own space) lies inside a body. */
function insideOf(solid) {
  const m = solid.at.clone().invert().elements;
  const e = 0.004;
  return (x, y, z) => {
    const a = m[0] * x + m[4] * y + m[8] * z + m[12];
    const b = m[1] * x + m[5] * y + m[9] * z + m[13];
    const c = m[2] * x + m[6] * y + m[10] * z + m[14];
    switch (solid.type) {
      case 'box': return Math.abs(a) < solid.half[0] + e && Math.abs(b) < solid.half[1] + e && Math.abs(c) < solid.half[2] + e;
      case 'ball': return a * a + b * b + c * c < solid.r * solid.r;
      case 'frustum': {
        if (Math.abs(b) > solid.h / 2 + e) return false;
        const r = solid.r0 + (solid.r1 - solid.r0) * (b / solid.h + 0.5);
        return a * a + c * c < (r * 0.97 + e) ** 2;
      }
      case 'planes': return solid.planes.every(([nx, ny, nz, d]) => nx * a + ny * b + nz * c < d + e);
      case 'arc': {
        if (b < -e || b > solid.h + e) return false;
        const t = b / solid.h;
        const r = Math.hypot(a, c);
        if (r > solid.r0 + (solid.r1 - solid.r0) * t + e || r < solid.inner - e) return false;
        const g = Math.atan2(a, c);
        const mid = (solid.a0 + solid.a1) / 2;
        const off = Math.abs(Math.atan2(Math.sin(g - mid), Math.cos(g - mid)));
        return off < (solid.a1 - solid.a0) / 2 + e / Math.max(r, 0.05);
      }
    }
    return false;
  };
}

function boundsOf(position, start, count) {
  const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (let i = start * 3; i < (start + count) * 3; i += 3) {
    for (let k = 0; k < 3; k++) {
      const v = position[i + k];
      if (v < b[k]) b[k] = v;
      if (v > b[k + 3]) b[k + 3] = v;
    }
  }
  return b;
}

/** All bodies of a building, to ask what covers a point, and how much sky one sees from it. */
class Heap {
  constructor(pieces) {
    this.bodies = [];
    const all = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    const loose = [];
    pieces.forEach((g, piece) => {
      const p = g.attributes.position.array;
      if (g.attributes.mark?.array[0] % STUD === KINDS.clear) return;
      for (const prim of g.userData?.prims || [{ start: 0, count: p.length / 3 }]) {
        const b = boundsOf(p, prim.start, prim.count);
        for (let k = 0; k < 3; k++) {
          all[k] = Math.min(all[k], b[k]);
          all[k + 3] = Math.max(all[k + 3], b[k + 3]);
        }
        if (prim.solid) this.bodies.push({ piece, prim, b, has: insideOf(prim.solid) });
        else loose.push([p, prim]);
      }
    });
    this.low = all.slice(0, 3).map((v) => v - CELL * 2);
    this.n = [0, 1, 2].map((k) => Math.ceil((all[k + 3] - all[k]) / CELL) + 5);
    this.full = new Uint8Array(this.n[0] * this.n[1] * this.n[2]);
    // Which bodies are near a place.
    this.near = new Map();
    const S = 0.25;
    this.bodies.forEach((o, i) => {
      for (let x = Math.floor((o.b[0] - 0.02) / S); x <= Math.floor((o.b[3] + 0.02) / S); x++)
        for (let y = Math.floor((o.b[1] - 0.02) / S); y <= Math.floor((o.b[4] + 0.02) / S); y++)
          for (let z = Math.floor((o.b[2] - 0.02) / S); z <= Math.floor((o.b[5] + 0.02) / S); z++) {
            const k = (x + 512) * 1048576 + (y + 512) * 1024 + z + 512;
            if (!this.near.has(k)) this.near.set(k, []);
            this.near.get(k).push(i);
          }
      const from = [0, 1, 2].map((k) => Math.floor((o.b[k] - this.low[k]) / CELL));
      const to = [0, 1, 2].map((k) => Math.floor((o.b[k + 3] - this.low[k]) / CELL));
      for (let x = from[0]; x <= to[0]; x++)
        for (let y = from[1]; y <= to[1]; y++)
          for (let z = from[2]; z <= to[2]; z++) {
            const q = this.index(x, y, z);
            if (q >= 0 && !this.full[q] && o.has(this.low[0] + (x + 0.5) * CELL, this.low[1] + (y + 0.5) * CELL, this.low[2] + (z + 0.5) * CELL)) this.full[q] = 1;
          }
    });
    // Whatever isn't a simple body counts by its skin.
    for (const [p, prim] of loose) {
      if (p === undefined) continue;
      for (let i = prim.start; i < prim.start + prim.count; i += 3) {
        const v = [0, 1, 2].map((k) => p.slice((i + k) * 3, (i + k) * 3 + 3));
        const long = Math.max(Math.hypot(...v[0].map((q, k) => q - v[1][k])), Math.hypot(...v[0].map((q, k) => q - v[2][k])), Math.hypot(...v[1].map((q, k) => q - v[2][k])));
        const m = Math.min(24, Math.ceil(long / (CELL * 0.8)));
        for (let a = 0; a <= m; a++)
          for (let b = 0; a + b <= m; b++) {
            const [s, t] = [a / m, b / m];
            const at = [0, 1, 2].map((k) => Math.floor((v[0][k] * (1 - s - t) + v[1][k] * s + v[2][k] * t - this.low[k]) / CELL));
            const q = this.index(...at);
            if (q >= 0) this.full[q] = 1;
          }
      }
    }
  }

  index(x, y, z) {
    if (x < 0 || y < 0 || z < 0 || x >= this.n[0] || y >= this.n[1] || z >= this.n[2]) return -1;
    return (x * this.n[1] + y) * this.n[2] + z;
  }

  /** The body that a point lies in, other than the one it belongs to. Its own piece's bodies count first. */
  cover(x, y, z, prim, piece) {
    const S = 0.25;
    const list = this.near.get((Math.floor(x / S) + 512) * 1048576 + (Math.floor(y / S) + 512) * 1024 + Math.floor(z / S) + 512);
    let found = 0;
    if (list) {
      for (const i of list) {
        const o = this.bodies[i];
        if (o.prim === prim || (found && o.piece !== piece)) continue;
        if (x < o.b[0] - 0.005 || y < o.b[1] - 0.005 || z < o.b[2] - 0.005 || x > o.b[3] + 0.005 || y > o.b[4] + 0.005 || z > o.b[5] + 0.005) continue;
        if (!o.has(x, y, z)) continue;
        if (o.piece === piece) return 2;
        found = 1;
      }
    }
    return found;
  }

  /** How open a corner is (0..1), or -1 if no sky can be seen from it at all. */
  light(x, y, z, nx, ny, nz) {
    let sum = 0;
    let shut = 0;
    let open = false;
    const [lx, ly, lz] = this.low;
    const [ax, ay, az] = [x + nx * CELL * 1.15, y + ny * CELL * 1.15, z + nz * CELL * 1.15];
    for (const [dx, dy, dz] of RAYS) {
      const w = dx * nx + dy * ny + dz * nz;
      if (w < 0.08) continue;
      sum += w;
      let hit = 0;
      for (let d = CELL * 0.5; d < REACH; d += CELL) {
        const py = ay + dy * d;
        if (py < 0) {
          hit = (1 - d / REACH) * 0.4;
          break;
        }
        const q = this.index(Math.floor((ax + dx * d - lx) / CELL), Math.floor((py - ly) / CELL), Math.floor((az + dz * d - lz) / CELL));
        if (q >= 0 && this.full[q]) {
          hit = 1 - (d / REACH) ** 1.5;
          break;
        }
      }
      shut += hit * w;
      if (hit === 0 && !open && dy > 0.1) {
        open = true;
        for (let d = REACH; d < 6; d += CELL) {
          const q = this.index(Math.floor((ax + dx * d - lx) / CELL), Math.floor((ay + dy * d - ly) / CELL), Math.floor((az + dz * d - lz) / CELL));
          if (q < 0) break;
          if (this.full[q]) {
            open = false;
            break;
          }
        }
      }
    }
    return open ? 1 - shut / sum : -1;
  }
}

const RAYS = Array.from({ length: 96 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 96;
  const a = i * 2.399963;
  const r = Math.sqrt(1 - y * y);
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});

// ---- one building -------------------------------------------------------------

/** Cuts long edges in half until none is longer than allowed, so that shade can change along a face. */
function finer(tri, most, out) {
  const [a, b, c] = tri;
  const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > most;
  const mid = (p, q) => {
    const m = p.map((v, i) => (v + q[i]) / 2);
    const l = Math.hypot(m[3], m[4], m[5]) || 1;
    for (let k = 3; k < 6; k++) m[k] /= l;
    return m;
  };
  const cut = [far(a, b), far(b, c), far(c, a)];
  const n = cut.filter(Boolean).length;
  if (!n) return void out.push(tri);
  if (n === 3) {
    const [x, y, z] = [mid(a, b), mid(b, c), mid(c, a)];
    for (const t of [[a, x, z], [x, b, y], [z, y, c], [x, y, z]]) finer(t, most, out);
    return;
  }
  // Turn it so that the first edge is cut, and with two the second as well.
  let t = tri;
  while (!(far(t[0], t[1]) && (n === 1 || far(t[1], t[2])))) t = [t[1], t[2], t[0]];
  const x = mid(t[0], t[1]);
  if (n === 1) for (const q of [[t[0], x, t[2]], [x, t[1], t[2]]]) finer(q, most, out);
  else {
    const y = mid(t[1], t[2]);
    for (const q of [[t[0], x, t[2]], [x, y, t[2]], [x, t[1], y]]) finer(q, most, out);
  }
}

function simple(solid) {
  // The body as it is seen from far away, for the shadow.
  const m = solid.at;
  const corners = (list) => list.map(([x, y, z]) => new THREE.Vector3(x, y, z).applyMatrix4(m).toArray());
  const ring = (r, y, n) => Array.from({ length: n }, (_, i) => [Math.sin((i / n) * Math.PI * 2) * r, y, Math.cos((i / n) * Math.PI * 2) * r]);
  const hull = (rings, n) => {
    const f = [];
    for (let k = 0; k + 1 < rings; k++) for (let i = 0; i < n; i++) {
      const [a, b] = [k * n + i, k * n + ((i + 1) % n)];
      f.push([a, b, b + n], [a, b + n, a + n]);
    }
    for (let i = 1; i + 1 < n; i++) f.push([0, i + 1, i], [(rings - 1) * n, (rings - 1) * n + i, (rings - 1) * n + i + 1]);
    return f;
  };
  switch (solid.type) {
    case 'box': {
      const [x, y, z] = solid.half;
      return [corners([[-x, -y, z], [x, -y, z], [x, -y, -z], [-x, -y, -z], [-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]]), hull(2, 4)];
    }
    case 'frustum': {
      const n = Math.max(solid.r0, solid.r1) > 0.3 ? 14 : 7;
      return [corners([...ring(solid.r0, -solid.h / 2, n), ...ring(solid.r1, solid.h / 2, n)]), hull(2, n)];
    }
    case 'ball': {
      const n = solid.r > 0.25 ? 12 : 6;
      const rows = solid.r > 0.25 ? 7 : 4;
      const all = [];
      for (let k = 0; k < rows; k++) {
        const a = Math.PI * (1 - (k + 0.35) / (rows - 0.3));
        all.push(...ring(Math.sin(a) * solid.r, Math.cos(a) * solid.r, n));
      }
      return [corners(all), hull(rows, n)];
    }
    case 'arc': {
      const { r0, r1, inner, h, a0, a1 } = solid;
      const n = Math.max(1, Math.round((a1 - a0) / 0.45));
      const all = [];
      const f = [];
      for (let i = 0; i <= n; i++) {
        const a = a0 + ((a1 - a0) * i) / n;
        const [x, z] = [Math.sin(a), Math.cos(a)];
        const in1 = Math.min(inner, r1 * 0.6);
        all.push([x * r0, 0, z * r0], [x * r1, h, z * r1], [x * in1, h, z * in1], [x * inner, 0, z * inner]);
        if (i === n) break;
        const [p, q] = [i * 4, i * 4 + 4];
        f.push([p, q, q + 1], [p, q + 1, p + 1], [p + 1, q + 1, q + 2], [p + 1, q + 2, p + 2], [p + 3, q, p], [p + 3, q + 3, q]);
      }
      return [corners(all), f];
    }
  }
  return null;
}

const colors = []; // of the building at work
const colorIndex = new Map();
function colorOf(r, g, b, mark) {
  let kind = mark % STUD;
  const team = teamKey[[r, g, b].map((v) => Math.round(v * 255)).join()];
  let hex;
  if (team !== undefined) {
    if (kind === KINDS.plastic || kind === KINDS.gold || kind === KINDS.chrome) kind = KINDS.team;
    hex = `#${team.map((v) => Math.round(srgb(v) * 255).toString(16).padStart(2, '0')).join('')}00`;
  } else hex = `#${[r, g, b].map((v) => Math.round(Math.min(1, Math.max(0, srgb(v))) * 255).toString(16).padStart(2, '0')).join('')}`;
  const key = hex + kind;
  if (!colorIndex.has(key)) {
    if (colors.length > 254) throw new Error('more than 255 colors in one building');
    colorIndex.set(key, colors.length);
    colors.push([hex, kind]);
  }
  return colorIndex.get(key);
}

/** The corners and faces of some pieces. `heap` tells what is hidden; without it everything is seen. */
function lay(name, at, list, heap) {
  const pos = [], nor = [], col = [], light = [], isStud = [], brick = [];
  const seen = [], studs = [], hidden = [];
  const shadePos = [], shadeBrick = [], shadeFaces = [];
  const known = new Map();
  const [ox, oy, oz] = at;
  const shutAway = (q) => q < 0;
  for (const { g, id } of list) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array, M = g.attributes.mark?.array;
    const count = P.length / 3;
    let visible = 0;
    const seenPrims = new Set();
    for (const prim of g.userData?.prims?.length ? g.userData.prims : [{ start: 0, count }]) {
      for (let i = prim.start; i < prim.start + prim.count; i += 3) {
        const corner = (k) => {
          const j = (i + k) * 3;
          const l = Math.hypot(N[j], N[j + 1], N[j + 2]) || 1;
          return [P[j], P[j + 1], P[j + 2], N[j] / l, N[j + 1] / l, N[j + 2] / l];
        };
        const t = [corner(0), corner(1), corner(2)];
        const mark = M ? M[i] : 0;
        const c = colorOf(C[i * 3], C[i * 3 + 1], C[i * 3 + 2], mark);
        const n = [0, 1, 2].map((k) => (t[0][k + 3] + t[1][k + 3] + t[2][k + 3]) / 3);
        const nl = Math.hypot(...n) || 1;
        // Is it covered everywhere?
        let cover = 0;
        if (heap && mark % STUD !== KINDS.clear) {
          const long = Math.max(...[[0, 1], [1, 2], [2, 0]].map(([a, b]) => Math.hypot(t[a][0] - t[b][0], t[a][1] - t[b][1], t[a][2] - t[b][2])));
          const m = Math.max(2, Math.min(16, Math.ceil(long / 0.07)));
          cover = 3;
          for (let a = 0; a <= m && cover; a++)
            for (let b = 0; a + b <= m && cover; b++) {
              // Not quite at the rim, where the next brick's gap is.
              const s = 0.04 + (0.88 * a) / m;
              const u = 0.04 + (0.88 * b) / m;
              const q = [0, 1, 2].map((k) => t[0][k] * (1 - s - u) + t[1][k] * s + t[2][k] * u + (n[k] / nl) * 0.013);
              cover = Math.min(cover, heap.cover(q[0], q[1], q[2], prim, id));
            }
        }
        if (cover === 2) continue; // by the same brick: nobody will ever see it
        const cut = [];
        if (cover || !heap || mark >= STUD) cut.push(t);
        else finer(t, n[1] / nl > 0.8 ? 0.42 : 0.62, cut);
        for (const f of cut) {
          const ids = f.map((v) => {
            const key = `${Math.round(v[0] * 5000)},${Math.round(v[1] * 5000)},${Math.round(v[2] * 5000)},${Math.round(v[3] * 60)},${Math.round(v[4] * 60)},${Math.round(v[5] * 60)},${c},${mark >= STUD ? 1 : 0},${id}`;
            let q = known.get(key);
            if (q === undefined) {
              known.set(key, (q = pos.length / 3));
              pos.push(v[0] - ox, v[1] - oy, v[2] - oz);
              nor.push(v[3], v[4], v[5]);
              col.push(c);
              light.push(heap ? heap.light(v[0], v[1], v[2], v[3], v[4], v[5]) : 1);
              isStud.push(mark >= STUD ? 1 : 0);
              brick.push(id);
            }
            return q;
          });
          if (ids[0] === ids[1] || ids[1] === ids[2] || ids[0] === ids[2]) continue;
          if (cover || ids.every((q) => shutAway(light[q])) || (n[1] / nl < -0.97 && t[0][1] < 1.5)) hidden.push(...ids);
          else {
            (mark >= STUD ? studs : seen).push(...ids);
            seenPrims.add(prim);
            visible++;
          }
        }
      }
    }
    // The shadow: only of what can be seen, and without studs.
    if (visible && !name.startsWith('glow')) {
      for (const prim of seenPrims) {
        if (M && (M[prim.start] >= STUD || M[prim.start] % STUD === KINDS.clear || M[prim.start] % STUD === KINDS.glow)) continue;
        const from = shadePos.length / 3;
        const s = prim.solid && simple(prim.solid);
        if (s) {
          for (const p of s[0]) shadePos.push(p[0] - ox, p[1] - oy, p[2] - oz);
          for (const f of s[1]) shadeFaces.push(...f.map((q) => q + from));
        } else {
          const own = new Map();
          for (let i = prim.start; i < prim.start + prim.count; i++) {
            const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
            const key = p.map((v) => Math.round(v * 500)).join();
            if (!own.has(key)) {
              own.set(key, shadePos.length / 3);
              shadePos.push(p[0] - ox, p[1] - oy, p[2] - oz);
            }
            shadeFaces.push(own.get(key));
          }
        }
        while (shadeBrick.length < shadePos.length / 3) shadeBrick.push(id);
      }
    }
  }
  return { name, at, pos, nor, col, light: light.map((v) => Math.max(0, v)), isStud, brick, seen, studs, hidden, shadePos, shadeBrick, shadeFaces };
}

/** Where flames could lick, if a design doesn't say: on top of it, spread out. */
function firesOf(heap, size) {
  const out = [];
  for (let i = 0; i < 60 && out.length < 6; i++) {
    const x = (hash(i * 7 + 1) - 0.5) * size * 0.7, z = (hash(i * 7 + 2) - 0.5) * size * 0.7;
    let y = heap.n[1] - 1;
    while (y > 0 && !heap.full[heap.index(Math.floor((x - heap.low[0]) / CELL), y, Math.floor((z - heap.low[2]) / CELL))]) y--;
    const h = heap.low[1] + y * CELL;
    if (h < 0.4 || out.some((p) => Math.hypot(p[0] - x, p[2] - z) < size * 0.2)) continue;
    out.push([+x.toFixed(2), +h.toFixed(2), +z.toFixed(2)]);
  }
  return out;
}

const pad = (b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
const raw = (a) => pad(Buffer.from(a.buffer, a.byteOffset, a.byteLength));

export function write(name, d, folder) {
  colors.length = 0;
  colorIndex.clear();
  const movers = [...(d.movers || [])];
  if (d.gun) movers.push({ name: 'gun', geometry: d.gun.geometry, at: d.gun.at });
  const clearOf = (g) => (g.attributes.mark?.array[0] ?? 0) % STUD === KINDS.clear;
  const bricks = [];
  const total = d.pieces.length;
  const heap = new Heap(d.pieces);
  const table = (g, order, shift = [0, 0, 0], mover = false) => {
    const b = boundsOf(g.attributes.position.array, 0, g.attributes.position.count);
    const half = [0, 1, 2].map((k) => (b[k + 3] - b[k]) / 2);
    const low = b[1] + shift[1];
    const loose = !mover && order > 0.12 && low > 0.12 && Math.max(...half) < 0.5 ? 1 : 0;
    bricks.push([0, 1, 2].map((k) => (b[k] + b[k + 3]) / 2), half, order, loose);
    return bricks.length / 4 - 1;
  };
  const all = d.pieces.map((g, i) => ({ g, id: table(g, i / total) }));
  const parts = [lay('body', [0, 0, 0], all.filter(({ g }) => !clearOf(g)), heap)];
  const clear = all.filter(({ g }) => clearOf(g));
  if (clear.length) parts.push(lay('glass', [0, 0, 0], clear, null));
  for (const [i, m] of movers.entries()) {
    const at = m.at || [0, 0, 0];
    const own = m.name || (m.glow ? 'glow' : m.glass ? 'glass' : 'part') + i;
    const kind = own.startsWith('glow') ? KINDS.glow : own.startsWith('glass') ? KINDS.clear : 0;
    const list = (m.pieces || [m.geometry]).map((g) => {
      const n = g.attributes.position.count;
      if (!g.attributes.mark) g.setAttribute('mark', new THREE.BufferAttribute(new Float32Array(n), 1));
      if (kind) g.attributes.mark.array.fill(kind);
      return { g, id: table(g, 0.93 + 0.06 * (i / movers.length), at, true) };
    });
    const part = lay(own, [0, 0, 0], list, null);
    part.at = at;
    parts.push(part);
  }
  // Hidden studs are only worth something while the bricks are loose.
  const head = { bricks: bricks.length / 4, colors: [...colors], parts: [] };
  const blocks = [];
  const flat = new Float32Array(head.bricks * 8);
  for (let i = 0; i < head.bricks; i++) flat.set([...bricks[i * 4], ...bricks[i * 4 + 1], bricks[i * 4 + 2], bricks[i * 4 + 3]], i * 8);
  blocks.push(raw(flat));
  for (const p of parts) {
    const n = p.pos.length / 3;
    const low = [0, 1, 2].map((k) => p.pos.reduce((m, v, i) => (i % 3 === k && v < m ? v : m), 1e9));
    const size = [0, 1, 2].map((k) => Math.max(1e-4, p.pos.reduce((m, v, i) => (i % 3 === k && v > m ? v : m), -1e9) - low[k]));
    const fit = (list) => Uint16Array.from(list, (v, i) => Math.max(0, Math.min(65535, Math.round(((v - low[i % 3]) / size[i % 3]) * 65535))));
    head.parts.push({ name: p.name, at: p.at, low, size, corners: n, faces: p.seen.length + p.studs.length, studs: p.studs.length, hidden: p.hidden.length, shade: p.shadePos.length / 3, shadeFaces: p.shadeFaces.length });
    blocks.push(raw(fit(p.pos)), raw(Int8Array.from(p.nor, (v) => Math.round(v * 127))), raw(Uint8Array.from(p.col)), raw(Uint8Array.from(p.light, (v) => Math.round(v * 255))), raw(Uint8Array.from(p.isStud)), raw(Uint16Array.from(p.brick)));
    blocks.push(raw(Uint32Array.from([...p.seen, ...p.studs])), raw(Uint32Array.from(p.hidden)));
    blocks.push(raw(fit(p.shadePos)), raw(Uint16Array.from(p.shadeBrick)), raw(Uint32Array.from(p.shadeFaces)));
  }
  const text = Buffer.from(JSON.stringify(head));
  const first = Buffer.alloc(4);
  const body = pad(text);
  first.writeUInt32LE(body.length);
  const whole = Buffer.concat([first, Buffer.concat([text, Buffer.alloc(body.length - text.length, 32)]), ...blocks]);
  const packed = deflateSync(whole, { level: 9 });
  writeFileSync(new URL(`${name}.bricks`, folder), packed);
  const sum = (k) => head.parts.reduce((s, p) => s + p[k] / 3, 0);
  console.log(`${name}: ${head.bricks} bricks, ${sum('faces')} triangles (${sum('studs')} of studs), ${sum('hidden')} hidden, shadow ${sum('shadeFaces')}, ${Math.round(packed.length / 1024)} KB`);
  return heap;
}

function placesOf(d, heap, size) {
  const own = d.places || {};
  const r = (v) => (Array.isArray(v) ? v.map(r) : typeof v === 'number' ? +v.toFixed(3) : v);
  return r({
    height: own.height ?? d.height,
    fires: own.fires?.length ? own.fires : firesOf(heap, size),
    chimneys: own.chimneys ?? (d.smoke || []).map(([x, y, z]) => [x, y, z, 0]),
    torches: own.torches ?? [],
    forge: own.forge ?? null,
    runes: own.runes ?? [],
    lamps: own.lamps ?? [],
    brews: own.brews ?? [],
    lanterns: own.lanterns ?? [],
    muzzle: own.muzzle ?? d.gun?.muzzle ?? null,
    stroke: own.stroke ?? 0,
    ...(own.moves ? { moves: own.moves } : {}),
  });
}

if (process.argv[1]?.endsWith('export_bricks.mjs')) {
  const only = process.argv.slice(2);
  const folder = new URL('../assets/buildings/', import.meta.url);
  mkdirSync(folder, { recursive: true });
  const file = new URL('../data/buildings.json', import.meta.url);
  const places = JSON.parse(readFileSync(file, 'utf8'));
  const jobs = [];
  for (const faction of ['human', 'orc', 'elf']) for (const type of TYPES) jobs.push([`${faction}_${type}`, type, faction]);
  for (const type of COMMON) jobs.push([`human_${type}`, type, 'human']);
  for (const [name, type, faction] of jobs) {
    if (only.length && !only.some((o) => name === o || (o.endsWith('_') && name.startsWith(o)))) continue;
    const d = type === 'keep' ? design('townhall', faction, 0, true) : type === 'guntower' ? design('tower', faction, 0, true) : design(type, faction, 0);
    if (!d) {
      console.log(`${name}: no design`);
      continue;
    }
    const heap = write(name, d, folder);
    const tiles = { townhall: 4, keep: 4, farm: 2, tower: 2, guntower: 2, wall: 1, cannon: 2 }[type] || 3;
    places[name] = placesOf(d, heap, tiles);
  }
  writeFileSync(file, JSON.stringify(places, null, 1));
}
