// Unpacks a glTF file whose data is meshopt-compressed (as Tripo exports them)
// into a plain one that Blender can read:
//   node tools/blender/unpack.mjs assets/source/tripo/orc_grunt.glb .shots/tripo/orc_grunt.glb
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const [, , from, to] = process.argv;
if (!to) throw new Error('Usage: node unpack.mjs <packed.glb> <plain.glb>');

const file = readFileSync(from);
if (file.toString('latin1', 0, 4) !== 'glTF') throw new Error(`${from} is not a binary glTF file`);
const jsonLength = file.readUInt32LE(12);
const gltf = JSON.parse(file.toString('utf8', 20, 20 + jsonLength));
const bin = file.subarray(20 + jsonLength + 8);

await MeshoptDecoder.ready;
const chunks = [];
let length = 0;
for (const view of gltf.bufferViews) {
  const packed = view.extensions?.EXT_meshopt_compression || view.extensions?.KHR_meshopt_compression;
  let data;
  if (packed) {
    data = new Uint8Array(packed.count * packed.byteStride);
    const source = bin.subarray(packed.byteOffset || 0, (packed.byteOffset || 0) + packed.byteLength);
    MeshoptDecoder.decodeGltfBuffer(data, packed.count, packed.byteStride, source, packed.mode, packed.filter);
  } else {
    data = bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
  }
  delete view.extensions;
  view.buffer = 0;
  view.byteOffset = length;
  view.byteLength = data.length;
  const pad = new Uint8Array((4 - (data.length % 4)) % 4);
  chunks.push(data, pad);
  length += data.length + pad.length;
}
gltf.buffers = [{ byteLength: length }];
for (const key of ['extensionsUsed', 'extensionsRequired']) {
  gltf[key] = (gltf[key] || []).filter((name) => !/meshopt_compression$/.test(name));
  if (!gltf[key].length) delete gltf[key];
}

const json = Buffer.from(JSON.stringify(gltf));
const text = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
const head = Buffer.alloc(20);
head.write('glTF', 0, 'latin1');
head.writeUInt32LE(2, 4);
head.writeUInt32LE(28 + text.length + length, 8);
head.writeUInt32LE(text.length, 12);
head.write('JSON', 16, 'latin1');
const binHead = Buffer.alloc(8);
binHead.writeUInt32LE(length, 0);
binHead.write('BIN\0', 4, 'latin1');
mkdirSync(dirname(to), { recursive: true });
writeFileSync(to, Buffer.concat([head, text, binHead, ...chunks]));
console.log(`${to}: ${gltf.meshes.length} mesh(es), ${Math.round((28 + text.length + length) / 1024)} KB`);
