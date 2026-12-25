// Starts several windows of the Godot game that play with each other, and compares what they come to:
//   node toybox/tools/windows.mjs [people=2] [head] [out=/tmp/m.png] [map=siege] [turns=300]
//        [online]                                they meet on the internet (server/meeting), not on this computer
//        [other=../warcraft2/godot]              the second player has the other game, from its project's folder
//        [cut=15] [quit=8] [spoil=8] [die=8]     what happens to the second player, after so many seconds
// Every window presses its own buttons (view/NetTest.cs). `head` shows them; otherwise there is
// nothing to see. GODOT names the program, if it is not where setup-windows.cmd puts it, and GAME a
// finished build to try instead, such as toybox/build/windows/ToyBox.exe.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { resolve as whole } from 'node:path';

const project = fileURLToPath(new URL('..', import.meta.url));
const usual = ['../../../', '../../../../'].map((up) => fileURLToPath(new URL(`${up}Godot/Godot_v4.6-stable_mono_win64/Godot_v4.6-stable_mono_win64_console.exe`, import.meta.url))).find(existsSync);
const godot = process.env.GODOT || usual || 'godot';
const options = Object.fromEntries(process.argv.slice(2).map((a) => a.split('=')).map(([k, v]) => [k, v ?? '1']));
const { people = '2', online, head, other, turns = '300', out, map, quit, die, seconds = '25' } = options;
// Several of these can run at the same time, if each has a tag of its own.
const NAMES = ['Ann', 'Bob', 'Cleo', 'Dan'].map((n) => n + (options.tag ?? ''));

const shared = [...(online ? ['online'] : []), ...(map ? [`map=${map}`] : []), `seconds=${seconds}`, `until=${turns}`, ...(out ? [`out=${out}`] : [])];
let tell; // the code of the room, which the others have to type if they meet on the internet
const room = new Promise((resolve) => (tell = resolve));
async function open(i, back = false) {
  const extra = i === 0 ? ['meet=host', `people=${people}`] : ['meet=join', `whose=${NAMES[0]}`, ...(i === 1 ? ['cut', 'quit', 'spoil', 'die'].filter((k) => options[k]).map((k) => `${k}=${options[k]}`) : [])];
  if (online && i && !back) extra.push(`code=${await room}`);
  if (back) extra.splice(0, extra.length, 'meet=back');
  const args = [...(head ? ['--windowed', '--resolution', '1280x720', '--position', `${40 + (i % 2) * 1320},${60 + (i >> 1) * 640}`] : ['--headless']), ...(process.env.GAME ? [] : ['--path', other && i === 1 ? whole(other) : project]), '--', ...extra, `name=${NAMES[i]}`, ...shared.map((s) => (s.startsWith('out=') ? s.replace('.png', `_${NAMES[i]}.png`) : s))];
  return new Promise((resolve) => {
    const p = spawn(process.env.GAME || godot, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let text = '';
    p.stdout.on('data', (d) => {
      text += d;
      const said = i === 0 && /host: code (\w{4})/.exec(text);
      if (said) tell(said[1]);
    });
    p.stderr.on('data', (d) => (text += d));
    const timer = setTimeout(() => p.kill(), 150_000);
    p.on('exit', (code) => {
      clearTimeout(timer);
      if (i === 0) tell('NONE');
      resolve({ i, code, text });
    });
  });
}

const done = await Promise.all(Array.from({ length: Number(people) }, async (_, i) => {
  const first = await open(i);
  if (i !== 1 || !die) return first;
  const second = await open(i, true);
  return { ...second, text: first.text.replace(/^sum.*$/gm, '') + second.text };
}));
let bad = 0;
const sums = new Map();
for (const { i, code, text } of done) {
  const lines = text.split(/\r?\n/);
  console.log(`---- ${NAMES[i]}${code ? `, ended with ${code}` : ''}`);
  for (const l of lines) {
    const m = /^sum (\d+) (\d+)/.exec(l);
    if (!m) {
      if (/^(host|join|back|FAIL): |ERROR|WARNING|rror:|xception|^\s+at /.test(l)) console.log(`  ${l}`);
      continue;
    }
    if (!sums.has(m[1])) sums.set(m[1], new Map());
    sums.get(m[1]).set(i, m[2]);
  }
  if (code) bad++;
}
const both = [...sums].filter(([, s]) => s.size > 1);
let apart = both.filter(([, s]) => new Set(s.values()).size > 1);
if (options.spoil) {
  // It has to go wrong once, and then be right again to the end.
  const mended = apart.length === 1 && both.at(-1)[1].size > 1 && both.at(-1)[0] !== apart[0][0];
  console.log(`apart at turn ${apart.map(([n]) => n)}, together again until turn ${both.at(-1)?.[0]}`);
  if (mended) apart = [];
  else bad++;
}
if (!quit && both.length < 10) bad++;
if (apart.length) bad++;
console.log(`${both.length} checksums compared, ${apart.length} differ${apart.length ? `, the first at turn ${apart[0][0]}` : ''}`);
console.log(bad ? 'FAIL' : 'ok: everybody played the same battle');
process.exit(bad ? 1 : 0);
