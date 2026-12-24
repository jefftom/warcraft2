// Draws the game's icon (tools/icon.html) and saves it in every size: node tools/icon.mjs
// Needs `npm install` (three) and Playwright's Chromium.

import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const require = createRequire(import.meta.url);
let playwright;
for (const name of ['playwright', '/opt/node22/lib/node_modules/playwright/index.js']) {
  try {
    playwright ||= require(name);
  } catch {
    // try the next one
  }
}
if (!playwright) throw new Error('Playwright not found. Install it with `npm install --no-save playwright`.');

const types = { '.html': 'text/html', '.js': 'text/javascript' };
const server = createServer(async (req, res) => {
  const file = join(root, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  try {
    if (!file.startsWith(root)) throw new Error('outside');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, r));
const browser = await playwright.chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error(e.message));
await page.goto(`http://localhost:${server.address().port}/tools/icon.html`);
await page.waitForFunction(() => window.draw, null, { timeout: 60000 });
const out = join(root, 'web/icons');
await mkdir(out, { recursive: true });
// iOS rounds the corners itself, so it gets a full square too.
for (const [name, size, full] of [['icon-64', 64], ['icon-180', 180, true], ['icon-192', 192], ['icon-512', 512], ['icon-512-maskable', 512, true]]) {
  const url = await page.evaluate(([s, f]) => window.draw(s, f), [size, !!full]);
  await writeFile(join(out, `${name}.png`), Buffer.from(url.split(',')[1], 'base64'));
  console.log(`web/icons/${name}.png`);
}
await browser.close();
server.close();
