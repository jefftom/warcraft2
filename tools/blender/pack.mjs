// Makes a skinned glTF file from Blender smaller without anything a loader has to
// unpack: short numbers for normals, texture coordinates and weights, and no
// animation tracks that never change.
//   node tools/blender/pack.mjs assets/models/painted/orc_grunt.glb
import { readFileSync, writeFileSync } from 'node:fs';

const FLOAT = 5126;
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function pack(path) {
  const file = readFileSync(path);
  if (file.toString('latin1', 0, 4) !== 'glTF') throw new Error(`${path} is not a binary glTF file`);
  const jsonLength = file.readUInt32LE(12);
  const gltf = JSON.parse(file.toString('utf8', 20, 20 + jsonLength));
  const bin = file.subarray(20 + jsonLength + 8);
  const viewOf = (i) => bin.subarray(gltf.bufferViews[i].byteOffset || 0, (gltf.bufferViews[i].byteOffset || 0) + gltf.bufferViews[i].byteLength);
  const floats = (a) => {
    const from = viewOf(a.bufferView);
    const n = SIZE[a.type];
    const stride = gltf.bufferViews[a.bufferView].byteStride || n * 4;
    return Array.from({ length: a.count }, (_, i) => Array.from({ length: n }, (_, j) => from.readFloatLE((a.byteOffset || 0) + i * stride + j * 4)));
  };
  const already = gltf.extensionsUsed?.includes('KHR_mesh_quantization');
  if (already) return console.log(`${path} is packed already`);

  // Tracks that hold still at the bone's own rest value do nothing.
  let dropped = 0;
  for (const clip of gltf.animations || []) {
    clip.channels = clip.channels.filter((c) => {
      const out = gltf.accessors[clip.samplers[c.sampler].output];
      const node = gltf.nodes[c.target.node];
      const rest = node[c.target.path] || { translation: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] }[c.target.path];
      const still = floats(out).every((v) => v.every((x, j) => Math.abs(x - rest[j]) < 2e-4));
      dropped += still;
      return !still;
    });
    const used = [...new Set(clip.channels.map((c) => c.sampler))];
    clip.samplers = used.map((i) => clip.samplers[i]);
    for (const c of clip.channels) c.sampler = used.indexOf(c.sampler);
  }

  // What each number may shrink to: component type, bytes, scale.
  const small = new Map();
  for (const mesh of gltf.meshes) {
    for (const { attributes } of mesh.primitives) {
      small.set(attributes.NORMAL, { type: 5120, size: 1, top: 127 });
      small.set(attributes.TEXCOORD_0, { type: 5123, size: 2, top: 65535 });
      small.set(attributes.WEIGHTS_0, { type: 5121, size: 1, top: 255, sum: true });
    }
  }
  for (const clip of gltf.animations || []) {
    for (const c of clip.channels) if (c.target.path === 'rotation') small.set(clip.samplers[c.sampler].output, { type: 5122, size: 2, top: 32767 });
  }

  const chunks = [];
  let length = 0;
  const views = [];
  const add = (data, more = {}) => {
    const pad = Buffer.alloc((4 - (data.length % 4)) % 4);
    views.push({ buffer: 0, byteOffset: length, byteLength: data.length, ...more });
    chunks.push(data, pad);
    length += data.length + pad.length;
    return views.length - 1;
  };
  const keep = new Map(); // accessors still in use: old index -> new
  const accessors = [];
  const use = (i) => {
    if (keep.has(i)) return keep.get(i);
    const a = { ...gltf.accessors[i] };
    const n = SIZE[a.type];
    const to = small.get(i);
    const target = gltf.bufferViews[a.bufferView].target;
    if (to && a.componentType === FLOAT) {
      const stride = Math.ceil((n * to.size) / 4) * 4;
      const data = Buffer.alloc(stride * a.count);
      floats(a).forEach((v, k) => {
        const q = v.map((x) => Math.round(Math.max(to.type === 5120 || to.type === 5122 ? -1 : 0, Math.min(1, x)) * to.top));
        if (to.sum) q[q.indexOf(Math.max(...q))] += to.top - q.reduce((s, x) => s + x, 0);
        q.forEach((x, j) => (to.size === 1 ? (to.type === 5120 ? data.writeInt8(x, k * stride + j) : data.writeUInt8(x, k * stride + j)) : to.type === 5122 ? data.writeInt16LE(x, k * stride + j * 2) : data.writeUInt16LE(x, k * stride + j * 2)));
      });
      a.componentType = to.type;
      a.normalized = true;
      delete a.min;
      delete a.max;
      a.bufferView = add(data, target ? { byteStride: stride, target } : {});
    } else {
      const bytes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[a.componentType] * n;
      const old = gltf.bufferViews[a.bufferView];
      const start = (old.byteOffset || 0) + (a.byteOffset || 0);
      a.bufferView = add(bin.subarray(start, start + (old.byteStride || bytes) * (a.count - 1) + bytes), { ...(old.byteStride && { byteStride: old.byteStride }), ...(target && { target }) });
    }
    delete a.byteOffset;
    accessors.push(a);
    keep.set(i, accessors.length - 1);
    return accessors.length - 1;
  };
  for (const mesh of gltf.meshes) {
    for (const p of mesh.primitives) {
      p.indices = use(p.indices);
      for (const k of Object.keys(p.attributes)) p.attributes[k] = use(p.attributes[k]);
    }
  }
  for (const s of gltf.skins || []) s.inverseBindMatrices = use(s.inverseBindMatrices);
  for (const clip of gltf.animations || []) for (const s of clip.samplers) Object.assign(s, { input: use(s.input), output: use(s.output) });
  for (const image of gltf.images || []) image.bufferView = add(viewOf(image.bufferView));
  Object.assign(gltf, { accessors, bufferViews: views, buffers: [{ byteLength: length }] });
  for (const key of ['extensionsUsed', 'extensionsRequired']) gltf[key] = [...(gltf[key] || []), 'KHR_mesh_quantization'];

  let json = Buffer.from(JSON.stringify(gltf));
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(20);
  head.write('glTF', 0, 'latin1');
  [2, 28 + json.length + length, json.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, 4 + i * 4));
  const binHead = Buffer.alloc(8);
  binHead.writeUInt32LE(length, 0);
  binHead.writeUInt32LE(0x004e4942, 4);
  const out = Buffer.concat([head, json, binHead, ...chunks]);
  writeFileSync(path, out);
  console.log(`${path}: ${Math.round(file.length / 1024)} KB -> ${Math.round(out.length / 1024)} KB, ${dropped} still tracks dropped`);
}

const paths = process.argv.slice(2);
if (!paths.length) throw new Error('Usage: node pack.mjs <model.glb> ...');
paths.forEach(pack);
