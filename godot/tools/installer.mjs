// Packs the finished Windows build (godot/build/windows) into an installer: node godot/tools/installer.mjs [quick]
// It takes two and a half minutes; `quick` packs nothing and takes seconds, for trying out a change to the installer.
// Needs NSIS 3 (nsis.sourceforge.io): unpacked beside the checkout as NSIS/, or its makensis.exe named in the variable NSIS.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const godot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const build = join(godot, 'build/windows');
const out = join(godot, 'build/KingdomsOfPlastic-Setup.exe');
const work = join(godot, 'build/installer');
const fresh = join(work, 'fresh.exe'); // takes the place of the last one when it is whole
const makensis = [process.env.NSIS, join(godot, '../../NSIS/makensis.exe')].find((p) => p && existsSync(p));
if (!makensis) throw new Error('NSIS is not there. See the first lines of this file.');
if (!existsSync(join(build, 'KingdomsTrial.pck'))) throw new Error('There is no Windows build yet. See "Builds" in godot/README.md.');

const version = /^config\/version="([\d.]+)"/m.exec(readFileSync(join(godot, 'project.godot'), 'utf8'))[1];
copyFileSync(join(godot, 'PLAY-ME.txt'), join(build, 'PLAY-ME.txt'));

const files = [];
const folders = ['']; // the outer ones first
for (const folder of folders) {
  for (const e of readdirSync(join(build, folder), { withFileTypes: true })) (e.isDirectory() ? folders : files).push(join(folder, e.name));
}
const text = (path) => path.replaceAll('/', '\\').replaceAll('$', '$$$$');
const inside = (path) => `"$INSTDIR${path && `\\${text(path)}`}"`;
const list = ['!macro INSTALL_FILES'];
for (const folder of folders) {
  list.push(`  SetOutPath ${inside(folder)}`);
  for (const f of files) if (relative(folder, f) === f.split(/[\\/]/).pop()) list.push(`  File "${text(join(build, f))}"`);
}
list.push('!macroend', '!macro REMOVE_FILES');
for (const f of files) list.push(`  Delete ${inside(f)}`);
for (const folder of folders.slice(1).reverse()) list.push(`  RMDir ${inside(folder)}`);
list.push('!macroend', '');
if (list.filter((l) => l.startsWith('  File ')).length !== files.length) throw new Error('A file is missing in the list.');
mkdirSync(work, { recursive: true });
writeFileSync(join(work, 'files.nsh'), list.join('\n'));

const bytes = files.reduce((n, f) => n + statSync(join(build, f)).size, 0);
const defines = {
  ...(process.argv.includes('quick') && { QUICK: 1 }),
  VERSION: version,
  VERSION4: [...version.split('.'), 0, 0, 0].slice(0, 4).join('.'),
  KILOBYTES: Math.ceil(bytes / 1024),
  LIST: join(work, 'files.nsh'),
  OUT: fresh,
};
execFileSync(makensis, ['-V2', '-WX', ...Object.entries(defines).map(([k, v]) => `-D${k}=${v}`), join(godot, 'installer/windows.nsi')], { stdio: 'inherit' });
try {
  renameSync(fresh, out);
} catch {
  throw new Error(`Something still uses ${out}, perhaps because it runs. The new one is here: ${fresh}`);
}

const MB = (n) => `${Math.round(n / 2 ** 20)} MB`;
console.log(`version ${version}: ${files.length} files, ${MB(bytes)}, packed into ${MB(statSync(out).size)}`);
console.log(out);
console.log(`sha256 ${createHash('sha256').update(readFileSync(out)).digest('hex')}`);
