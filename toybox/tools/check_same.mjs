// Both games play in the same matches, so their numbers and maps have to be the same to the byte: node toybox/tools/check_same.mjs
import { readFileSync, readdirSync } from 'node:fs';

const at = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const names = ['rules.json', 'net.json', ...readdirSync(new URL('../../godot/data/maps/', import.meta.url)).map((f) => `maps/${f}`)];
const bad = names.filter((n) => at(`godot/data/${n}`) !== at(`toybox/data/${n}`));
for (const n of bad) console.log(`not the same: ${n}`);
console.log(bad.length ? 'FAIL' : `ok: ${names.length} files are the same in both games`);
process.exitCode = bad.length ? 1 : 0;
