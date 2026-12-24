// Turns the map's byte arrays into short text and back, for saved games and maps.

/** Byte arrays as "value*count" runs: maps are mostly long stretches of one tile. */
export function packBytes(bytes) {
  const out = [];
  for (let i = 0; i < bytes.length; ) {
    let n = 1;
    while (i + n < bytes.length && bytes[i + n] === bytes[i]) n++;
    out.push(n > 1 ? `${bytes[i].toString(36)}*${n.toString(36)}` : bytes[i].toString(36));
    i += n;
  }
  return out.join(' ');
}

export function unpackBytes(text, length) {
  const out = new Uint8Array(length);
  let i = 0;
  for (const run of String(text).split(' ')) {
    const [v, n = '1'] = run.split('*');
    const value = parseInt(v, 36);
    const count = parseInt(n, 36);
    if (!(value >= 0 && value < 256 && count > 0 && i + count <= length)) throw new Error('The map data is damaged.');
    out.fill(value, i, i + count);
    i += count;
  }
  if (i !== length) throw new Error('The map data is damaged.');
  return out;
}
