// Thinner versions of the figures, for crowds and for views from high up: a
// soldier forty pixels tall doesn't need nine thousand triangles, twice with
// its shadow.

import * as THREE from 'three';

const thinned = new WeakMap(); // geometry -> its thin version, or itself if there is nothing to gain
const KEPT = ['position', 'normal', 'color', 'uv', 'skinIndex', 'skinWeight'];
const WORTH = 1500; // triangles; anything simpler stays as it is

/**
 * Pulls together all corners that lie in the same small cell, look about the same
 * way, belong to the same bone and have the same color. Triangles left without an area go.
 */
function pullTogether(geo, cell) {
  const { position, normal, color, skinIndex, skinWeight } = geo.attributes;
  const n = position.count;
  const cells = new Map();
  const own = new Uint32Array(n);
  const first = []; // of each cell: the corner it takes color and bone from
  const sum = [];
  const byte = (x) => Math.round(x * 31);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const [a, b, c] = [normal.getX(i), normal.getY(i), normal.getZ(i)];
    const [A, B, C] = [Math.abs(a), Math.abs(b), Math.abs(c)];
    const side = A > B && A > C ? (a > 0 ? 0 : 1) : B > C ? (b > 0 ? 2 : 3) : c > 0 ? 4 : 5;
    const paint = color ? `${byte(color.getX(i))},${byte(color.getY(i))},${byte(color.getZ(i))}` : '';
    const key = `${Math.round(x / cell)},${Math.round(y / cell)},${Math.round(z / cell)},${side},${skinIndex ? skinIndex.getX(i) : 0},${paint}`;
    let k = cells.get(key);
    if (k === undefined) {
      cells.set(key, (k = first.length));
      first.push(i);
      sum.push([0, 0, 0, 0, 0, 0, 0]);
    }
    own[i] = k;
    const s = sum[k];
    s[0] += x;
    s[1] += y;
    s[2] += z;
    s[3] += a;
    s[4] += b;
    s[5] += c;
    s[6]++;
  }

  const index = [];
  const corner = (i) => own[geo.index ? geo.index.getX(i) : i];
  const count = geo.index ? geo.index.count : n;
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)];
    if (a !== b && b !== c && c !== a) index.push(a, b, c);
  }

  const out = new THREE.BufferGeometry();
  const pos = new Float32Array(first.length * 3);
  const nor = new Float32Array(first.length * 3);
  sum.forEach((s, k) => {
    const long = Math.hypot(s[3], s[4], s[5]) || 1;
    for (let j = 0; j < 3; j++) {
      pos[k * 3 + j] = s[j] / s[6];
      nor[k * 3 + j] = s[3 + j] / long;
    }
  });
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  for (const [name, attr] of Object.entries({ color, skinIndex, skinWeight })) {
    if (!attr) continue;
    const list = new attr.array.constructor(first.length * attr.itemSize);
    first.forEach((i, k) => {
      for (let j = 0; j < attr.itemSize; j++) list[k * attr.itemSize + j] = attr.array[(attr.isInterleavedBufferAttribute ? attr.offset + i * attr.data.stride : i * attr.itemSize) + j];
    });
    out.setAttribute(name, new THREE.BufferAttribute(list, attr.itemSize, attr.normalized));
  }
  out.setIndex(index);
  return out;
}

/** The geometry to draw in place of `geo` where nobody looks closely; made once and kept. */
export function thin(geo, cell = 0.05) {
  let out = thinned.get(geo);
  if (out) return out;
  const triangles = (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
  const simple = triangles < WORTH || !geo.attributes.normal || geo.groups.length > 0 || Object.keys(geo.attributes).some((name) => !KEPT.includes(name));
  out = simple ? geo : pullTogether(geo, cell);
  if (out !== geo && out.index.count / 3 > triangles * 0.75) out = geo;
  thinned.set(geo, out);
  // Goes when the full one goes.
  if (out !== geo) geo.addEventListener('dispose', () => out.dispose());
  return out;
}
