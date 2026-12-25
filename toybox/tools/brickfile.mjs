// Bricks as files that the game reads in one go (view/BrickMesh.cs): every corner in 16 bytes, and
// for each brick what it needs to fly off by itself.
import * as THREE from 'three';

// The team's colors: red says how bright (as sRGB), green how much white is mixed in.
const TEAM = [[[1, 0, 1], [1, 0, 0]], [[0.5, 0, 1], [0.76, 0, 0]], [[1, 0.5, 1], [1, 0.6, 0]]];
const near = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 0.03;

/** Which way up a brick lies flat, its middle, and how high that is then. */
function lying(g) {
  const p = g.attributes.position;
  const [a, b, c, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const sides = [];
  let all = 0;
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    n.crossVectors(b.sub(a), c.sub(a));
    const area = n.length();
    if (area < 1e-9) continue;
    n.divideScalar(area);
    all += area;
    const s = sides.find((x) => Math.abs(x.n.dot(n)) > 0.995);
    if (s) s.area += area;
    else sides.push({ n: n.clone(), area });
  }
  const extent = (d) => {
    let [lo, hi] = [Infinity, -Infinity];
    for (let i = 0; i < p.count; i++) {
      const k = p.getX(i) * d.x + p.getY(i) * d.y + p.getZ(i) * d.z;
      lo = Math.min(lo, k);
      hi = Math.max(hi, k);
    }
    return [lo, hi];
  };
  const wide = (d) => extent(d)[1] - extent(d)[0];
  let good = sides.filter((s) => s.area > all * 0.04);
  if (!good.length) good = [{ n: new THREE.Vector3(0, 1, 0) }];
  const up = good.map((s) => [wide(s.n), s.n]).sort((x, y) => x[0] - y[0])[0][1].clone();
  const across = good.filter((s) => Math.abs(s.n.dot(up)) < 0.05).sort((x, y) => y.area - x.area)[0]?.n.clone() || new THREE.Vector3(Math.abs(up.x) > 0.8 ? 0 : 1, 0, Math.abs(up.x) > 0.8 ? 1 : 0);
  across.addScaledVector(up, -across.dot(up)).normalize();
  const third = new THREE.Vector3().crossVectors(across, up);
  const middle = new THREE.Vector3();
  for (const d of [across, up, third]) {
    const [lo, hi] = extent(d);
    middle.addScaledVector(d, (lo + hi) / 2);
  }
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, up, third));
  return { middle, q, half: wide(up) / 2 };
}

const RAYS = 40;
const rays = Array.from({ length: RAYS }, (_, i) => {
  const y = 1 - ((i + 0.5) * 2) / RAYS;
  const a = i * 2.39996;
  const r = Math.sqrt(1 - y * y);
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});

/** How open every corner lies: 0 in the deepest nook. `reach`: how far away something still throws shade. */
function shades(bricks, reach, ground) {
  const solids = bricks.map((b) => {
    const tri = [];
    const lo = [1e9, 1e9, 1e9];
    const hi = [-1e9, -1e9, -1e9];
    const p = b.g.attributes.position.array;
    const f = b.g.attributes.fine.array;
    for (let i = 0; i < p.length; i += 9) {
      if (f[i / 3]) continue;
      tri.push(p.slice(i, i + 9));
      for (let k = 0; k < 9; k++) {
        lo[k % 3] = Math.min(lo[k % 3], p[i + k]);
        hi[k % 3] = Math.max(hi[k % 3], p[i + k]);
      }
    }
    return { tri, lo, hi };
  });
  const hits = (o, d, s) => {
    let [t0, t1] = [0, reach];
    for (let k = 0; k < 3; k++) {
      const inv = 1 / (d[k] || 1e-9);
      let [a, b] = [(s.lo[k] - o[k]) * inv, (s.hi[k] - o[k]) * inv];
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, b);
      if (t0 > t1) return Infinity;
    }
    let best = Infinity;
    for (const t of s.tri) {
      const [e1x, e1y, e1z, e2x, e2y, e2z] = [t[3] - t[0], t[4] - t[1], t[5] - t[2], t[6] - t[0], t[7] - t[1], t[8] - t[2]];
      const [px, py, pz] = [d[1] * e2z - d[2] * e2y, d[2] * e2x - d[0] * e2z, d[0] * e2y - d[1] * e2x];
      const det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-12) continue;
      const [sx, sy, sz] = [o[0] - t[0], o[1] - t[1], o[2] - t[2]];
      const u = (sx * px + sy * py + sz * pz) / det;
      if (u < 0 || u > 1) continue;
      const [qx, qy, qz] = [sy * e1z - sz * e1y, sz * e1x - sx * e1z, sx * e1y - sy * e1x];
      const v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
      if (v < 0 || u + v > 1) continue;
      const w = (e2x * qx + e2y * qy + e2z * qz) / det;
      if (w > 0.002 && w < best) best = w;
    }
    return best;
  };
  const known = new Map();
  return (p, n) => {
    const key = [...p, ...n].map((v) => Math.round(v * 500)).join();
    if (known.has(key)) return known.get(key);
    const o = p.map((v, i) => v + n[i] * 0.004);
    let [open, sum] = [0, 0];
    for (const d of rays) {
      const c = d[0] * n[0] + d[1] * n[1] + d[2] * n[2];
      if (c < 0.05) continue;
      sum += c;
      let t = Infinity;
      for (const s of solids) t = Math.min(t, hits(o, d, s));
      if (ground !== null && d[1] < 0) t = Math.min(t, (o[1] - ground) / -d[1] + reach * 0.4);
      open += c * Math.min(1, Math.max(0, t) / reach) ** 0.6;
    }
    const v = sum ? open / sum : 1;
    known.set(key, v);
    return v;
  };
}

/**
 * bricks: [{ g: geometry of toykit.js, bone }]. Returns the file, and what is in it.
 * options: reach of the shade, ground (height, or null for none).
 */
export function pack(bricks, { reach = 0.5, ground = 0 } = {}) {
  const shade = shades(bricks, reach, ground);
  const table = [];
  const corners = new Map();
  const list = []; // [x, y, z, brick, nx, ny, nz, shade, r, g, b, kind]
  const [light, rest] = [[], []];
  let far = 0;
  bricks.forEach(({ g, bone }, b) => {
    const { middle, q, half } = lying(g);
    // A number of its own, the same whenever the tool runs.
    const random = (Math.sin((b + 1) * 12.9898 + middle.y * 7.1) * 43758.5453) % 1;
    table.push({ middle, q, half, bone, random: Math.abs(random) });
    const { position, normal, color, kind, fine } = g.attributes;
    for (let i = 0; i < position.count; i++) {
      const p = [position.getX(i), position.getY(i), position.getZ(i)];
      let n = [normal.getX(i), normal.getY(i), normal.getZ(i)];
      const l = Math.hypot(...n) || 1;
      n = n.map((v) => v / l);
      let c = [color.getX(i), color.getY(i), color.getZ(i)];
      let k = kind.getX(i);
      const team = TEAM.find(([t]) => near(t, c));
      if (team) [c, k] = [team[1], 1];
      const key = `${b}|${p.map((v) => v.toFixed(4))}|${n.map((v) => v.toFixed(2))}|${c.map((v) => v.toFixed(2))}|${k}`;
      let at = corners.get(key);
      if (at === undefined) {
        corners.set(key, (at = list.length));
        list.push([...p, b, ...n, shade(p, n), ...c, k, fine.getX(i)]);
        for (const v of p) far = Math.max(far, Math.abs(v));
      }
      (fine.getX(i) ? rest : light).push(at);
    }
  });
  // Whatever the light mesh needs comes first, corners as well as triangles.
  const order = list.map((_, i) => i).sort((a, b) => list[a][12] - list[b][12] || a - b);
  const now = new Uint32Array(list.length);
  order.forEach((old, i) => (now[old] = i));
  const thin = list.filter((v) => !v[12]).length;
  if (list.length > 65535) throw new Error(`${list.length} corners are too many`);
  const flat = (tri) => {
    const out = [];
    for (let i = 0; i < tri.length; i += 3) {
      const [a, b, c] = [now[tri[i]], now[tri[i + 1]], now[tri[i + 2]]];
      if (a !== b && b !== c && c !== a) out.push(a, b, c);
    }
    return out;
  };
  const [near_, more] = [flat(light), flat(rest)];
  const idx = [...near_, ...more];
  const scale = (far * 1.001) / 32767;
  const buffer = Buffer.alloc(32 + table.length * 48 + list.length * 16 + idx.length * 2);
  let o = 0;
  for (const v of [0x4b495242, 1, table.length, list.length, thin, idx.length, near_.length]) o = buffer.writeUInt32LE(v, o);
  o = buffer.writeFloatLE(scale, o);
  const ranks = table.map((_, i) => i).sort((a, b) => table[a].middle.y - table[b].middle.y);
  const rank = [];
  ranks.forEach((b, i) => (rank[b] = i / table.length));
  table.forEach((t, i) => {
    for (const v of [t.middle.x, t.middle.y, t.middle.z, t.random, t.q.x, t.q.y, t.q.z, t.q.w, t.half, rank[i], t.bone, 0]) o = buffer.writeFloatLE(v, o);
  });
  for (const old of order) {
    const v = list[old];
    for (let k = 0; k < 3; k++) o = buffer.writeInt16LE(Math.round(v[k] / scale), o);
    o = buffer.writeUInt16LE(v[3], o);
    for (let k = 4; k < 7; k++) o = buffer.writeInt8(Math.round(v[k] * 127), o);
    o = buffer.writeUInt8(Math.round(Math.min(1, v[7]) * 255), o);
    for (let k = 8; k < 11; k++) o = buffer.writeUInt8(Math.round(Math.min(1, Math.max(0, v[k])) * 255), o);
    o = buffer.writeUInt8(v[11], o);
  }
  for (const i of idx) o = buffer.writeUInt16LE(i, o);
  return { buffer, bricks: table.length, corners: list.length, triangles: idx.length / 3, light: near_.length / 3 };
}
