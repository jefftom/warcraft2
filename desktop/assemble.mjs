// Puts everything the desktop program needs into app/: main.js, the web build
// without its service worker, and the relay in one file.

import { execFileSync } from 'node:child_process';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, '..');
const app = join(here, 'app');

execFileSync(process.execPath, [join(root, 'scripts/build.js')], { stdio: 'inherit' });
await rm(app, { recursive: true, force: true });
await mkdir(app, { recursive: true });
await cp(join(root, 'dist/web'), join(app, 'web'), { recursive: true, filter: (f) => !f.endsWith('sw.js') });
const page = join(app, 'web/index.html');
await writeFile(page, (await readFile(page, 'utf8')).replace(' data-worker="sw.js"', ''));
await cp(join(here, 'main.js'), join(app, 'main.js'));
const { version, description, license } = JSON.parse(await readFile(join(here, 'package.json'), 'utf8'));
await writeFile(join(app, 'package.json'), JSON.stringify({ name: 'kingdoms-of-plastic', productName: 'Kingdoms of Plastic', version, description, license, type: 'module', main: 'main.js' }, null, 2));
await build({
  entryPoints: [join(root, 'server/relay.js')],
  outfile: join(app, 'relay.js'),
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  external: ['bufferutil', 'utf-8-validate'],
  banner: { js: "import { createRequire } from 'node:module';\nconst require = createRequire(import.meta.url);" },
  logLevel: 'warning',
});
console.log('Assembled desktop/app');
