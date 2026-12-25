// Godot can't read the short numbers (KHR_mesh_quantization) that the painted figures are
// packed with. This writes them out as ordinary ones:   node toybox/tools/figures.mjs
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';

const from = new URL('../../assets/models/painted/', import.meta.url);
const to = new URL('../assets/figures/', import.meta.url);
mkdirSync(to, { recursive: true });
const TYPES = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1] };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

for (const file of readdirSync(from).filter((f) => f.endsWith('.glb'))) {
  const b = readFileSync(new URL(file, from));
  const n = b.readUInt32LE(12);
  const g = JSON.parse(b.subarray(20, 20 + n).toString());
  const bin = b.subarray(28 + n);
  const chunks = [];
  let length = 0;
  const put = (bytes, more = {}) => {
    const pad = (4 - (length % 4)) % 4;
    chunks.push(Buffer.alloc(pad), Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    length += pad;
    const view = { buffer: 0, byteOffset: length, byteLength: bytes.byteLength, ...more };
    length += bytes.byteLength;
    return views.push(view) - 1;
  };
  const views = [];
  const loose = new Set(g.meshes.flatMap((m) => m.primitives.flatMap((p) => Object.entries(p.attributes).filter(([k]) => /POSITION|NORMAL|TEXCOORD/.test(k)).map(([, i]) => i))));
  g.accessors.forEach((a, i) => {
    const v = g.bufferViews[a.bufferView];
    const [Type, max] = TYPES[a.componentType];
    const w = SIZE[a.type];
    const stride = v.byteStride || w * Type.BYTES_PER_ELEMENT;
    const out = new (loose.has(i) ? Float32Array : Type)(a.count * w);
    const at = (v.byteOffset || 0) + (a.byteOffset || 0);
    for (let k = 0; k < a.count; k++) {
      const row = new Type(bin.buffer.slice(bin.byteOffset + at + k * stride, bin.byteOffset + at + k * stride + w * Type.BYTES_PER_ELEMENT));
      for (let c = 0; c < w; c++) out[k * w + c] = loose.has(i) && a.normalized ? Math.max(-1, row[c] / max) : row[c];
    }
    if (loose.has(i)) {
      a.componentType = 5126;
      delete a.normalized;
      if (a.min) {
        a.min = Array.from({ length: w }, (_, c) => Math.min(...Array.from({ length: a.count }, (_, k) => out[k * w + c])));
        a.max = Array.from({ length: w }, (_, c) => Math.max(...Array.from({ length: a.count }, (_, k) => out[k * w + c])));
      }
    }
    a.bufferView = put(out);
    delete a.byteOffset;
  });
  for (const im of g.images || []) {
    const v = g.bufferViews[im.bufferView];
    im.bufferView = put(bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength));
  }
  g.bufferViews = views;
  g.buffers = [{ byteLength: length }];
  for (const k of ['extensionsUsed', 'extensionsRequired']) g[k] = (g[k] || []).filter((e) => e !== 'KHR_mesh_quantization');
  let json = Buffer.from(JSON.stringify(g));
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
  chunks.push(Buffer.alloc((4 - (length % 4)) % 4));
  const body = Buffer.concat(chunks);
  const head = Buffer.alloc(20);
  head.write('glTF', 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(28 + json.length + body.length, 8);
  head.writeUInt32LE(json.length, 12);
  head.write('JSON', 16);
  const mid = Buffer.alloc(8);
  mid.writeUInt32LE(body.length, 0);
  mid.write('BIN\0', 4);
  writeFileSync(new URL(file, to), Buffer.concat([head, json, mid, body]));
  console.log(file, body.length);
}
