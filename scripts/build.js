// Bundles the game, three.js included, in two ways:
//   dist/ironvale.html   one self-contained file that runs from file://
//   dist/web/            a page, a script, a style sheet and the assets, for any
//                        web server; it starts sooner, as sounds load when needed
// Also writes dist/ironvale.fragment.html (the single file without the
// <html>/<head>/<body> wrapper) for hosts that supply their own.

import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build as esbuild } from 'esbuild';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));

// A page opened from disk can't fetch the models and sounds, so they travel
// inside the script; src/embedded.js unpacks them. `--no-music` leaves the
// music out for a file about a third of the size.
const music = !process.argv.includes('--no-music');

async function embeddedAssets() {
  const out = {};
  for (const [dir, keep, gzip] of [
    ['assets/models', (f) => f.endsWith('.glb'), true],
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
  const html = await readFile(join(root, 'index.html'), 'utf8');
  const head = html.match(/<!-- BUILD:HEAD -->([\s\S]*?)<!-- \/BUILD:HEAD -->/)[1].trim();
  const body = html.match(/<!-- BUILD:BODY -->([\s\S]*?)<!-- \/BUILD:BODY -->/)[1].trim();
  const safeJs = js.replace(/<\/script/gi, '<\\/script');

  const fragment = `${head}\n<style>\n${css}\n</style>\n${body}\n<script>\n${safeJs}\n</script>\n`;
  const page = (style, code) => `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n${head}\n${style}\n</head>\n<body>\n${body}\n${code}\n</body>\n</html>\n`;
  const standalone = page(`<style>\n${css}\n</style>`, `<script>\n${safeJs}\n</script>`);

  await mkdir(join(root, 'dist'), { recursive: true });
  await writeFile(join(root, 'dist/ironvale.html'), standalone);
  await writeFile(join(root, 'dist/ironvale.fragment.html'), fragment);
  console.log(`Built dist/ironvale.html (${(standalone.length / 1024).toFixed(0)} KB)`);

  const web = join(root, 'dist/web');
  await rm(web, { recursive: true, force: true });
  await mkdir(web, { recursive: true });
  await writeFile(join(web, 'index.html'), page('<link rel="stylesheet" href="styles.css">', '<script src="game.js"></script>'));
  await writeFile(join(web, 'styles.css'), css);
  await writeFile(join(web, 'game.js'), script);
  for (const dir of ['assets/models', 'assets/audio']) {
    await cp(join(root, dir), join(web, dir), { recursive: true, filter: (from) => !/\.\w+$/.test(from) || /\.(glb|mp3)$/.test(from) });
  }
  console.log(`Built dist/web/ (${(script.length / 1024).toFixed(0)} KB of code, and the assets)`);
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
