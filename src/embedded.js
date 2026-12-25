// Reads files that ship with the game: over HTTP normally, or from the copy
// that scripts/build.js embeds in the single-file build, because a page opened
// from disk can't fetch anything.

const embedded = () => globalThis.__KOP_ASSETS__ || null;

/** The bytes of a file such as 'assets/models/orc_grunt.glb'. */
export async function loadBytes(path, base = '') {
  const packed = embedded()?.[path];
  if (packed) {
    const raw = Uint8Array.from(atob(packed.data), (c) => c.charCodeAt(0));
    if (!packed.gzip) return raw.buffer;
    return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  if (embedded()) throw new Error(`${path} is not part of this build`);
  const res = await fetch(base + path);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.arrayBuffer();
}

/** A URL an <audio> element can stream from. */
export async function mediaUrl(path, type) {
  if (!embedded()) return path;
  return URL.createObjectURL(new Blob([await loadBytes(path)], { type }));
}
