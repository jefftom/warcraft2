// Units that the current game makes in code (engines, ships, flyers, casters...): writes their
// parts for tools/buildings.py to refine, and plays every one of them through its moves,
// so that all the poses lie ready:   node godot/tools/export_engines.mjs <folder> [name...]
//
// data/engines/<name>.poses: half floats, three rows of a 3x4 matrix for each bone, pose after pose.
// data/engines.json: which rows belong to which clip, and what the view wants to know.
import { mkdirSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import * as THREE from 'three';
import { TEAM_COLORS, TILE, defsOf } from '../../src/config.js';

Object.assign(TEAM_COLORS[0], { main: '#ff00ff', dark: '#8000ff', light: '#ff80ff' });
registerHooks({
  load(url, context, next) {
    const r = next(url, context);
    return url.endsWith('/three/units.js') ? { ...r, source: `${r.source}\nexport { RIGS };` } : r;
  },
});
const { RIGS } = await import('../../src/three/units.js');
const { Kit, Pose, compose } = await import('../../src/three/unit-kit.js');
const { teamColors } = await import('../../src/three/palette.js');
const [out, ...only] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const data = new URL('../data/', import.meta.url);
mkdirSync(new URL('engines/', data), { recursive: true });

const RATE = 60;
const TYPES = ['catapult', 'barrow', 'scout', 'flyer', 'caster', 'tanker', 'transport', 'destroyer', 'battleship', 'diver'];
let seed = 1;
Math.random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
// What a pose function asks of the layer besides the pose is dust and sparks, which the view makes itself.
const nobody = new Proxy(() => {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : nobody), apply: () => undefined });

const half = new Uint16Array(1);
const toHalf = (v) => {
  half[0] = THREE.DataUtils.toHalfFloat(v);
  return half[0];
};

/** One unit, played through its moves. */
class Actor {
  constructor(rig, def) {
    this.rig = rig;
    this.pose = new Pose();
    this.clock = 0;
    this.st = { type: '', owner: 0, yaw: 0, walk: 0, chop: 0, guard: 0, aim: 0, draw: 0, beat: -1, seed: 0.3, frame: 0, x: 0, y: 0, z: 0, turn: 0, shot: 0, fired: false, rise: 0, climb: 0, side: 0 };
    this.u = { def, moving: false, order: null, walkAnim: 0, workAnim: 0, attackAnim: 0, cooldown: 0, recharge: 0, flash: 0, buff: null, mana: 100, life: 20, hp: 10, maxHp: 10, carry: null, cargo: [], surfaced: 0, isAsleep: false, isHammering: false, dirX: 0, dirY: 1 };
  }

  /** One step of time; returns the matrices of all bones. */
  step() {
    const { rig, u, st, pose } = this;
    const dt = 1 / RATE;
    this.clock += dt;
    if (u.moving) u.walkAnim += dt * u.def.speed;
    if (u.attackAnim > 0) u.attackAnim -= dt;
    if (u.cooldown > 0) u.cooldown -= dt;
    st.walk += ((u.moving ? 1 : 0) - st.walk) * Math.min(1, dt * (rig.sea ? 1.6 : 10));
    st.fired = u.attackAnim > st.shot + 0.05;
    st.shot = Math.max(0, u.attackAnim);
    if (rig.depth) st.rise = u.surfaced > 0 ? 1 : 0;
    pose.reset(rig.nb);
    rig.pose(pose, u, st, this.clock, dt, nobody);
    compose(rig, pose);
    const m = new Float32Array(rig.nb * 12);
    for (let j = 0; j < rig.nb; j++) {
      const e = pose.W[j].elements;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) m[j * 12 + r * 4 + c] = e[c * 4 + r];
    }
    return m;
  }

  record(seconds) {
    return Array.from({ length: Math.round(seconds * RATE) }, () => this.step());
  }
}

const apart = (a, b) => a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0);

/** Finds the round that comes closest to closing, and closes it. */
function loop(actor, least, most) {
  actor.record(2);
  const film = actor.record(most + 0.5);
  let best = 0;
  let score = Infinity;
  for (let n = Math.round(least * RATE); n <= most * RATE; n++) {
    let d = 0;
    for (const k of [0, 7, 15, 23]) d += apart(film[k], film[n + k]);
    d += 0.0005 * n / RATE;
    if (d < score) [best, score] = [n, d];
  }
  const ease = Math.min(18, best >> 2);
  const round = film.slice(0, best + 1);
  for (let k = 0; k <= ease; k++) {
    const t = k / ease;
    const s = t * t * (3 - 2 * t);
    // The end leads over into what came before the beginning of the next round.
    round[best - ease + k] = film[best - ease + k].map((v, i) => v + (film[0][i] - film[best][i]) * s);
  }
  return { frames: round, seconds: best / RATE, gap: Math.sqrt(score) };
}

const about = {};
for (const faction of ['human', 'orc', 'elf']) {
  for (const type of [...TYPES, ...(faction === 'human' ? ['duck', 'bones'] : [])]) {
    const name = `${faction}_${type}`;
    if (only.length && !only.includes(name)) continue;
    const rig = RIGS[faction][type];
    const def = defsOf(faction).units[type] || defsOf('human').units.footman;
    const kit = new Kit(rig);
    rig.build(kit, teamColors(0));
    const parts = kit.parts.map(({ g, bone, mat }) => {
      const flat = g.index ? g.toNonIndexed() : g;
      if (rig.scale !== 1) flat.scale(rig.scale, rig.scale, rig.scale);
      return { bone, material: mat, position: Array.from(flat.attributes.position.array, (v) => +v.toFixed(5)), color: Array.from(flat.attributes.color.array, (v) => +v.toFixed(4)) };
    });
    writeFileSync(`${out}/${name}.json`, JSON.stringify({ bones: rig.nb, parts }));

    const make = (more = {}, still = {}) => {
      const a = new Actor(rig, def);
      Object.assign(a.u, more);
      Object.assign(a.st, still);
      return a;
    };
    const clips = {};
    const steady = (clip, more, least = 1.2, most = 6) => (clips[clip] = loop(make(more), least, most));
    const moving = { moving: true, order: { type: 'move' } };
    steady('Idle', {}, 2.5, 8);
    steady('Walk', moving, 0.4, 5);
    if (type === 'tanker' || type === 'transport') {
      const full = type === 'tanker' ? { carry: { type: 'oil', amount: 20 } } : { cargo: [1, 2, 3, 4, 5, 6] };
      steady('Load', full, 2.5, 8);
      steady('Haul', { ...full, ...moving }, 0.4, 5);
    }
    if (type === 'barrow') steady('Haul', { moving: true, order: { type: 'blast' } }, 0.4, 5);
    if (type === 'diver') {
      steady('Load', { surfaced: 1 }, 2.5, 8);
      steady('Haul', { ...moving, surfaced: 1 }, 0.4, 5);
    }
    if (def.damage > 0 && type !== 'barrow' && type !== 'duck') {
      const a = make({ order: { type: 'attack', target: 1 }, surfaced: 1 }, { side: rig.broadside ? 1 : 0 });
      const shoot = () => Object.assign(a.u, { attackAnim: 0.3, cooldown: def.cooldown });
      shoot();
      a.record(def.cooldown);
      shoot();
      clips.Attack = { frames: a.record(def.cooldown), seconds: def.cooldown };
    }
    if (type === 'caster') {
      const a = make({ mana: 100 });
      a.record(1.5);
      Object.assign(a.u, { mana: 50, attackAnim: 0.3, recharge: 1 });
      clips.Cast = { frames: a.record(0.95), seconds: 0.95 };
    }
    const rows = [];
    const table = {};
    for (const [clip, { frames, seconds, gap }] of Object.entries(clips)) {
      table[clip] = [rows.length, frames.length - 1, +seconds.toFixed(3)];
      rows.push(...frames);
      if (gap > 0.35) console.log(`  ${name} ${clip}: the round doesn't quite close (${gap.toFixed(2)})`);
    }
    const poses = new Uint16Array(rows.length * rig.nb * 12);
    rows.forEach((r, i) => r.forEach((v, k) => (poses[i * rig.nb * 12 + k] = toHalf(v))));
    writeFileSync(new URL(`engines/${name}.poses`, data), Buffer.from(poses.buffer));
    const pick = ({ turn = 13, depth = 0, broadside = false, size = null, muzzles = [], stacks = [], light = null, fuse = false, sea = false }) => ({ turn, depth, broadside, size, muzzles, stacks, light, fuse, sea });
    about[name] = { bones: rig.nb, clips: table, height: rig.metrics.height, radius: rig.metrics.radius, ...pick(rig) };
    console.log(name, rig.nb, 'bones,', rows.length, 'poses:', Object.entries(clips).map(([k, c]) => `${k} ${c.seconds.toFixed(2)}`).join(' '));
  }
}
if (!only.length) writeFileSync(new URL('engines.json', data), JSON.stringify(about, null, 1));
