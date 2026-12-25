// Cuts the packed recordings of assets/audio into one file for each clip, which Godot can
// start at once:   node toybox/tools/sounds.mjs     (needs ffmpeg)
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { AUDIO } from '../../src/audio-manifest.js';

const from = new URL('../../assets/audio/', import.meta.url).pathname;
const to = new URL('../assets/audio/', import.meta.url).pathname;
mkdirSync(`${to}clips`, { recursive: true });
const EFFECTS = Object.keys(AUDIO.effects);
const list = {};
function cut(file, name, clips) {
  const parts = clips.map(([start, length], i) => `[s${i}]atrim=start=${start}:duration=${length},asetpts=PTS-STARTPTS,afade=t=out:st=${Math.max(0, length - 0.03).toFixed(3)}:d=0.03[o${i}]`);
  const split = `[0:a]asplit=${clips.length}${clips.map((_, i) => `[s${i}]`).join('')}`;
  const args = ['-v', 'error', '-y', '-i', `${from}${file}.mp3`, '-filter_complex', [split, ...parts].join(';')];
  clips.forEach((_, i) => args.push('-map', `[o${i}]`, '-c:a', 'libvorbis', '-q:a', '6', '-fflags', '+bitexact', '-flags:a', '+bitexact', `${to}clips/${name}_${i}.ogg`));
  execFileSync('ffmpeg', args);
  list[name] = clips.length;
}
for (const name of EFFECTS) cut('effects', name, AUDIO.effects[name]);
for (const [who, kinds] of Object.entries(AUDIO.voices)) for (const [what, clips] of Object.entries(kinds)) cut(`voice_${who}`, `${who}_${what}`, clips);
for (const [season, clip] of Object.entries(AUDIO.lands)) cut(`land_${season}`, `land_${season}`, [clip]);
writeFileSync(new URL('../data/audio.json', import.meta.url), JSON.stringify(list, null, 1));
console.log(Object.keys(list).length, 'kinds,', Object.values(list).reduce((a, b) => a + b), 'clips');
