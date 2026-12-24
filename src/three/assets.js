// Loads .glb models, either over HTTP or from the copies the single-file build
// embeds (scripts/build.js puts them, gzipped and base64-encoded, in
// globalThis.__KOP_ASSETS__, because a page opened from disk can't fetch files).

import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

async function inflate(base64) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

/** Resolves to the parsed glTF at `base + path`. */
export async function loadModel(path, base = '') {
  const loader = new GLTFLoader();
  const inline = globalThis.__KOP_ASSETS__?.[path];
  if (inline) return loader.parseAsync(await inflate(inline), '');
  return loader.loadAsync(base + path);
}
