// Cuts the packed recordings of assets/audio into one file for each clip, which Godot can
// start at once:   node godot/tools/sounds.mjs     (needs ffmpeg)
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { AUDIO } from '../../src/audio-manifest.js';

const from = new URL('../../assets/audio/', import.meta.url).pathname;
const to = new URL('../assets/audio/', import.meta.url).pathname;
mkdirSync(`${to}clips`, { recursive: true });
const EFFECTS = ['chop', 'collapse', 'hit', 'hitBuilding', 'bow', 'axe', 'death', 'build', 'treefall', 'gold', 'alert', 'meadow'];
const list = {};
function cut(file, name, clips) {
  const parts = clips.map(([start, length], i) => `[s${i}]atrim=start=${start}:duration=${length},asetpts=PTS-STARTPTS,afade=t=out:st=${Math.max(0, length - 0.03).toFixed(3)}:d=0.03[o${i}]`);
  const split = `[0:a]asplit=${clips.length}${clips.map((_, i) => `[s${i}]`).join('')}`;
  const args = ['-v', 'error', '-y', '-i', `${from}${file}.mp3`, '-filter_complex', [split, ...parts].join(';')];
  clips.forEach((_, i) => args.push('-map', `[o${i}]`, '-c:a', 'libvorbis', '-q:a', '6', `${to}clips/${name}_${i}.ogg`));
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
