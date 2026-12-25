// Makes a folder with a program to start, for this computer's system or for the
// ones named: node pack.mjs win32 darwin linux

import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { packager } from '@electron/packager';

const here = fileURLToPath(new URL('.', import.meta.url));
const platform = process.argv.slice(2);
const made = await packager({
  dir: join(here, 'app'),
  out: join(here, 'out'),
  name: 'Kingdoms of Plastic',
  overwrite: true,
  asar: true,
  ...(platform.length ? { platform, arch: ['x64', ...(platform.includes('darwin') ? ['arm64'] : [])] } : {}),
});
for (const dir of made) console.log(`Packed ${dir}`);
