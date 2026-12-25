import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const DIR = new URL('../assets/models/painted/', import.meta.url);
const code = readFileSync(new URL('../src/three/painted.js', import.meta.url), 'utf8');
const listed = [...code.matchAll(/assets\/models\/painted\/(\w+\.glb)/g)].map((m) => m[1]);

test('every painted figure in the list has its file, and no file is left over', () => {
  assert.ok(listed.length > 0);
  assert.deepEqual(readdirSync(DIR).filter((f) => f.endsWith('.glb')).sort(), [...listed].sort());
});

for (const name of listed) {
  test(`${name} is what the game expects, and light enough for an army`, () => {
    const file = readFileSync(new URL(name, DIR));
    // A mount and its rider are two in one.
    const rides = new RegExp(`${name.replace('.', '\\.')}'[^}]*mount: true`).test(code);
    // An engine has one or two of its crew behind it.
    const engine = new RegExp(`${name.replace('.', '\\.')}'[^}]*engine: true`).test(code);
    assert.equal(engine, /_catapult\.glb$/.test(name));
    // A load that goes off has someone to push it, who runs instead of fighting.
    const powder = new RegExp(`${name.replace('.', '\\.')}'[^}]*powder: '(fuse|spores)'`).test(code);
    assert.equal(powder, /_barrow\.glb$/.test(name));
    const several = rides || engine || powder;
    // There is one of each hero, so they may be finer.
    const hero = new RegExp(`(champion|captain)': \\{\\s*path: '[\\w/]*/${name.replace('.', '\\.')}'`).test(code);
    assert.equal(hero, /_(champion|captain)\.glb$/.test(name));
    assert.ok(file.length < (several || hero ? 960 : 850) * 1024, `${Math.round(file.length / 1024)} KB`);
    const gltf = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
    const node = (n) => gltf.nodes.find((x) => x.name === n);
    // Workers carry tools and loads, and have clips for both.
    const works = new RegExp(`${name.replace('.', '\\.')}'[^}]*works: true`).test(code);
    // Casters have one for a spell, and something that shines.
    const glow = new RegExp(`${name.replace('.', '\\.')}'[^}]*glow: \\{ on: '(\\w+)'`).exec(code)?.[1];
    assert.equal(!!glow, /_caster\.glb$/.test(name));
    if (glow) assert.ok(gltf.skins[node('Full').skin].joints.includes(gltf.nodes.indexOf(node(glow))), `the bone ${glow}`);
    if (engine || powder) {
      const bones = gltf.skins[node('Full').skin].joints.map((i) => gltf.nodes[i].name);
      const crew = bones.findIndex((n) => /^[ab]_/.test(n));
      assert.ok(crew > 0 && bones.every((n, i) => i >= crew === /^[ab]_/.test(n)), 'the bones of the machine first, then those of its crew');
      for (const bone of engine ? ['front', 'rear', 'arm', 'shot', 'winch'] : ['base', 'wheel', 'tip']) assert.ok(bones.indexOf(bone) >= 0, `the bone ${bone}`);
    }
    const clips = [powder ? 'Run' : 'Attack', 'Idle', 'Walk', ...(works ? ['Haul', 'Load', 'Work'] : []), ...(glow ? ['Cast'] : [])];
    assert.deepEqual(gltf.animations.map((a) => a.name).sort(), clips.sort());
    for (const tool of ['pick', 'sack', 'logs']) assert.equal(!!node(tool), works, tool);
    const triangles = (n) => gltf.accessors[gltf.meshes[node(n).mesh].primitives[0].indices].count / 3;
    for (const n of ['Full', 'Light']) assert.equal(gltf.meshes[node(n).mesh].primitives.length, 1, `${n}: one material, so one draw call`);
    assert.deepEqual(gltf.skins[node('Full').skin].joints, gltf.skins[node('Light').skin].joints);
    assert.ok(triangles('Full') <= (several ? 10800 : 9000), `${triangles('Full')} triangles`);
    assert.ok(triangles('Light') <= (hero ? 4000 : several ? 3000 : 2600), `${triangles('Light')} triangles in the light one`);
    assert.equal(gltf.images.length, 1);
  });
}
