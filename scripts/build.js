// Bundles the game, three.js included, in two ways:
//   dist/ironvale.html   one self-contained file that runs from file://
//   dist/web/            a page, a script, a style sheet and the assets, for any
//                        web server; it starts sooner, as sounds load when needed,
//                        and can be installed and played without a connection
// Also writes dist/ironvale.fragment.html (the single file without the
// <html>/<head>/<body> wrapper) for hosts that supply their own.

import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build as esbuild } from 'esbuild';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));

// A page opened from disk can't fetch the models and sounds, so they travel
// inside the script; src/embedded.js unpacks them. `--no-music` leaves the
// music out for a file about a third of the size.
const music = !process.argv.includes('--no-music');

const WEB_HEAD = `<link rel="icon" href="icons/icon-64.png">
<link rel="apple-touch-icon" href="icons/icon-180.png">
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#14100c">
<link rel="stylesheet" href="styles.css">`;

async function embeddedAssets() {
  const out = {};
  for (const [dir, keep, gzip] of [
    ['assets/models', (f) => f.endsWith('.glb'), true],
    ['assets/models/painted', (f) => f.endsWith('.glb'), true],
    ['assets/audio', (f) => f.endsWith('.mp3') && (music || !f.startsWith('music_')), false],
    ['assets/audio/story', (f) => f.endsWith('.mp3'), false],
  ]) {
    for (const name of (await readdir(join(root, dir))).filter(keep).sort()) {
      const bytes = await readFile(join(root, dir, name));
      out[`${dir}/${name}`] = { gzip, data: (gzip ? gzipSync(bytes, { level: 9 }) : bytes).toString('base64') };
    }
  }
  return `globalThis.__KOP_ASSETS__=${JSON.stringify(out)};`;
}

/** The style sheet with the fonts inside. */
async function withFonts(css) {
  let out = css;
  for (const [, file] of css.matchAll(/url\((assets\/fonts\/[^)]+)\)/g)) {
    out = out.replace(`url(${file})`, `url(data:font/woff2;base64,${(await readFile(join(root, file))).toString('base64')})`);
  }
  return out;
}

// What the service worker has to have before the game can start without a connection.
const CORE = /^(index\.html|styles\.css|game\.js|manifest\.webmanifest|icons\/.*|assets\/audio\/effects\.mp3|assets\/fonts\/[a-z0-9-]+(?<!-ext)\.woff2)$/;

/** The service worker, with the list of everything in `web`. */
async function worker(web) {
  const files = {};
  for (const e of (await readdir(web, { recursive: true, withFileTypes: true })).filter((f) => f.isFile())) {
    const file = join(e.parentPath ?? e.path, e.name);
    const path = relative(web, file).split(sep).join('/');
    const bytes = await readFile(file);
    files[path] = [createHash('sha256').update(bytes).digest('hex').slice(0, 16), bytes.length, ...(CORE.test(path) ? [1] : [])];
  }
  const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1)));
  const source = await readFile(join(root, 'web/sw.js'), 'utf8');
  if (!source.includes('const FILES = {};')) throw new Error('web/sw.js has no place for the list of files');
  return source.replace('const FILES = {};', `const FILES = ${JSON.stringify(sorted)};`);
}

async function build() {
  const result = await esbuild({
    entryPoints: [join(root, 'src/main.js')],
    bundle: true,
    format: 'iife',
    target: 'es2020',
    minify: true,
    legalComments: 'inline',
    write: false,
    logLevel: 'warning',
  });
  const script = result.outputFiles[0].text;
  const js = `${await embeddedAssets()}\n${script}`;
  const css = await readFile(join(root, 'styles.css'), 'utf8');
  const cssAlone = await withFonts(css);
  const html = await readFile(join(root, 'index.html'), 'utf8');
  const head = html.match(/<!-- BUILD:HEAD -->([\s\S]*?)<!-- \/BUILD:HEAD -->/)[1].trim();
  const body = html.match(/<!-- BUILD:BODY -->([\s\S]*?)<!-- \/BUILD:BODY -->/)[1].trim();
  const safeJs = js.replace(/<\/script/gi, '<\\/script');

  const fragment = `${head}\n<style>\n${cssAlone}\n</style>\n${body}\n<script>\n${safeJs}\n</script>\n`;
  const page = (style, code) => `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n${head}\n${style}\n</head>\n<body>\n${body}\n${code}\n</body>\n</html>\n`;
  const icon = (await readFile(join(root, 'web/icons/icon-64.png'))).toString('base64');
  const standalone = page(`<link rel="icon" href="data:image/png;base64,${icon}">\n<style>\n${cssAlone}\n</style>`, `<script>\n${safeJs}\n</script>`);

  await mkdir(join(root, 'dist'), { recursive: true });
  await writeFile(join(root, 'dist/ironvale.html'), standalone);
  await writeFile(join(root, 'dist/ironvale.fragment.html'), fragment);
  console.log(`Built dist/ironvale.html (${(standalone.length / 1024).toFixed(0)} KB)`);

  const web = join(root, 'dist/web');
  await rm(web, { recursive: true, force: true });
  await mkdir(web, { recursive: true });
  await writeFile(join(web, 'index.html'), page(WEB_HEAD, '<script src="game.js" data-worker="sw.js"></script>'));
  await writeFile(join(web, 'styles.css'), css);
  await writeFile(join(web, 'game.js'), script);
  for (const dir of ['assets/models', 'assets/audio', 'assets/fonts']) {
    await cp(join(root, dir), join(web, dir), { recursive: true, filter: (from) => !/\.\w+$/.test(from) || /\.(glb|mp3|woff2|txt)$/.test(from) });
  }
  await cp(join(root, 'web/icons'), join(web, 'icons'), { recursive: true });
  await cp(join(root, 'web/manifest.webmanifest'), join(web, 'manifest.webmanifest'));
  await writeFile(join(web, 'sw.js'), await worker(web));
  console.log(`Built dist/web/ (${(script.length / 1024).toFixed(0)} KB of code, and the assets)`);
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
