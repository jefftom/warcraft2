// Cuts the packed recordings of assets/audio into one file for each clip, which Godot can
// start at once:   node godot/tools/sounds.mjs     (needs ffmpeg)
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { AUDIO } from '../../src/audio-manifest.js';

const from = new URL('../../assets/audio/', import.meta.url).pathname;
const to = new URL('../assets/audio/', import.meta.url).pathname;
rmSync(`${to}clips`, { recursive: true, force: true });
mkdirSync(`${to}clips`, { recursive: true });
const EFFECTS = ['chop', 'collapse', 'hit', 'hitBuilding', 'bow', 'axe', 'death', 'build', 'treefall', 'gold', 'alert', 'meadow'];
const list = {};
function cut(file, name, clips) {
  const args = ['-v', 'error', '-y', '-i', `${from}${file}.mp3`];
  clips.forEach(([start, length], i) => args.push('-map', '0:a', '-ss', String(start), '-t', String(length), '-af', `afade=t=out:st=${Math.max(0, length - 0.03).toFixed(3)}:d=0.03`, '-c:a', 'libvorbis', '-q:a', '6', `${to}clips/${name}_${i}.ogg`));
  execFileSync('ffmpeg', args);
  list[name] = clips.length;
}
for (const name of EFFECTS) cut('effects', name, AUDIO.effects[name]);
for (const side of ['human', 'orc']) {
  for (const who of ['peasant', 'footman', 'archer', 'herald']) {
    for (const [what, clips] of Object.entries(AUDIO.voices[`${side}_${who}`])) cut(`voice_${side}_${who}`, `${side}_${who}_${what}`, clips);
  }
}
writeFileSync(new URL('../data/audio.json', import.meta.url), JSON.stringify(list, null, 1));
console.log(Object.keys(list).length, 'kinds,', Object.values(list).reduce((a, b) => a + b), 'clips');
