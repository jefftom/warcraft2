// The machines and ships that are built of bricks (tools/bricks/machines.js, fleet.js): writes their
// pieces as data/engines/<name>.bricks and plays each through its moves, so that all poses lie ready:
//   node toybox/tools/export_engines.mjs [name...]
//
// data/engines/<name>.poses: half floats, three rows of a 3x4 matrix for each bone, pose after pose.
// data/engines.json: which rows belong to which clip, and what the view wants to know.
//
// A machine is (tc) => ({ joints, pose, about }):
//   joints: { name: { at: [x, y, z], parent, geos: [pieces where they stand at rest], glow: [pieces that shine] } }, parents first
//   pose(b, s): moves the bones b.<name>, which stand at rest when it is called. s = { clip, t: seconds, T: the clip's length,
//     k: t / T, go: 0 at rest or 1 under way, roll: how far it has come, spin: grows by 5 a second under way, since: seconds since
//     the last shot (9: none), left: seconds to the next, kick: 1 at a shot, 0 after 0.6 s, loaded, rise: 1 out of the water }
//   about: height, radius, turn, size, muzzles... (see `known`), idle and walk (seconds), stride (instead of walk: tiles in one round)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { pack } from './brickfile.mjs';
import { TEAM, glow } from './bricks/toykit.js';

const RATE = 60;
const only = process.argv.slice(2);
const data = new URL('../data/', import.meta.url);
mkdirSync(new URL('engines/', data), { recursive: true });
const rules = JSON.parse(readFileSync(new URL('rules.json', data)));
const table = JSON.parse(readFileSync(new URL('engines.json', data)));
const known = { height: 1, radius: 0.55, turn: 5, depth: 0, broadside: false, size: null, muzzles: [], stacks: [], light: null, fuse: false, sea: false, float: 0.5, force: 1 };

const half = new Uint16Array(1);
const toHalf = (v) => {
  half[0] = THREE.DataUtils.toHalfFloat(v);
  return half[0];
};
let seed = 1;
Math.random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

const machines = {};
for (const [file, name] of [['machines.js', 'MACHINES'], ['fleet.js', 'FLEET']]) {
  const url = new URL(`bricks/${file}`, import.meta.url);
  if (!existsSync(url)) continue;
  for (const [faction, types] of Object.entries((await import(url))[name])) for (const [type, make] of Object.entries(types)) machines[`${faction}_${type}`] = { faction, type, make };
}

for (const [name, { faction, type, make }] of Object.entries(machines)) {
  if (only.length && !only.includes(name)) continue;
  const { joints, pose, about } = make(TEAM);
  const def = rules.factions[faction].units[type];
  const names = Object.keys(joints);
  const pieces = [];
  names.forEach((n, bone) => {
    for (const g of [joints[n].geos || []].flat(9).filter(Boolean)) pieces.push({ g, bone });
    for (const g of glow([joints[n].glow || []].flat(9).filter(Boolean))) pieces.push({ g, bone });
  });
  const sea = def.moves === 'sea';
  const file = pack(pieces, { ground: def.moves ? null : 0, reach: about.reach || 0.5 });
  writeFileSync(new URL(`engines/${name}.bricks`, data), file.buffer);

  // Bones, and how far each corner is from its bone's own place.
  const root = new THREE.Group();
  const bones = {};
  for (const n of names) {
    const { at, parent } = joints[n];
    const b = (bones[n] = new THREE.Bone());
    b.position.set(...at);
    if (parent) b.position.sub(new THREE.Vector3(...joints[parent].at));
    (parent ? bones[parent] : root).add(b);
    b.userData.rest = b.position.clone();
  }
  const back = names.map((n) => new THREE.Matrix4().makeTranslation(...joints[n].at.map((v) => -v)));
  const m = new THREE.Matrix4();
  const moment = (s) => {
    for (const b of Object.values(bones)) {
      b.position.copy(b.userData.rest);
      b.rotation.set(0, 0, 0);
      b.scale.setScalar(1);
    }
    pose(bones, s);
    root.updateMatrixWorld(true);
    const out = new Float32Array(names.length * 12);
    names.forEach((n, j) => {
      const e = m.multiplyMatrices(bones[n].matrixWorld, back[j]).elements;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) out[j * 12 + r * 4 + c] = e[c * 4 + r];
    });
    return out;
  };

  const clips = {};
  const film = (clip, seconds, more = {}) => {
    const n = Math.round(seconds * RATE);
    const still = { clip, T: seconds, go: 0, roll: 0, spin: 0, since: 9, left: 9, kick: 0, loaded: false, rise: 0, ...more };
    const at = (i) => {
      const t = (i / n) * seconds;
      const s = { ...still, t, k: i / n };
      if (still.go) Object.assign(s, { roll: t * def.speed, spin: t * 5 });
      if (clip === 'Attack') Object.assign(s, { since: t, left: seconds - t, kick: Math.max(0, 1 - t / 0.6) });
      return moment(s);
    };
    const frames = Array.from({ length: n + 1 }, (_, i) => at(i));
    // Whatever doesn't come round by itself is led over into what came before the beginning.
    const gap = Math.sqrt(frames[0].reduce((s, v, i) => s + (v - frames[n][i]) ** 2, 0));
    if (gap > 0.02 && clip !== 'Attack') {
      const ease = Math.min(24, n >> 2);
      for (let k = 0; k <= ease; k++) {
        const w = (k / ease) ** 2 * (3 - (2 * k) / ease);
        const before = at(k - ease);
        frames[n - ease + k] = frames[n - ease + k].map((v, i) => v + (before[i] - v) * w);
      }
      console.log(`  ${name} ${clip}: led over, the ends lay ${gap.toFixed(2)} apart`);
    }
    clips[clip] = { frames, seconds };
  };
  const [idle, walk] = [about.idle || 6, about.stride ? about.stride / def.speed : about.walk || (Math.PI * 2 * 3) / 5];
  film('Idle', idle);
  film('Walk', walk, { go: 1 });
  if (type === 'tanker' || type === 'transport') {
    film('Load', idle, { loaded: true });
    film('Haul', walk, { loaded: true, go: 1 });
  }
  if (type === 'barrow') film('Haul', walk, { loaded: true, go: 1 });
  if (type === 'diver') {
    film('Load', idle, { rise: 1 });
    film('Haul', walk, { rise: 1, go: 1 });
  }
  if (def.damage > 0 && type !== 'barrow') film('Attack', def.cooldown, { rise: 1 });

  const rows = [];
  const where = {};
  for (const [clip, { frames, seconds }] of Object.entries(clips)) {
    where[clip] = [rows.length, frames.length - 1, +seconds.toFixed(4)];
    rows.push(...frames);
  }
  const out = new Uint16Array(rows.length * names.length * 12);
  rows.forEach((r, i) => r.forEach((v, k) => (out[i * names.length * 12 + k] = toHalf(v))));
  writeFileSync(new URL(`engines/${name}.poses`, data), Buffer.from(out.buffer));
  const said = Object.fromEntries(Object.entries(known).map(([k, v]) => [k, about[k] ?? v]));
  table[name] = { bones: names.length, clips: where, ...said, sea };
  console.log(`${name}: ${file.bricks} bricks, ${file.triangles} triangles (${file.light} light), ${names.length} bones, ${rows.length} poses${file.triangles > 12000 ? '   TOO MANY TRIANGLES' : ''}`);
}
writeFileSync(new URL('engines.json', data), JSON.stringify(table, null, 1));
