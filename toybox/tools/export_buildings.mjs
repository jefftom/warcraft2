// Writes the buildings that the current game makes in code as plain triangles, for
// tools/buildings.py to refine:   node toybox/tools/export_buildings.mjs <folder>
import { mkdirSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import * as THREE from 'three';
import { TEAM_COLORS } from '../../src/config.js';

// Colors that nothing else has, to find the team's again.
Object.assign(TEAM_COLORS[0], { main: '#ff00ff', dark: '#8000ff', light: '#ff80ff' });
Object.assign(TEAM_COLORS[-1], TEAM_COLORS[-1]);
// A look at what the module keeps to itself: where smoke rises and flames would lick.
registerHooks({
  load(url, context, next) {
    const r = next(url, context);
    return url.endsWith('/three/buildings.js') ? { ...r, source: `${r.source}\nexport { defs, DESIGNS };` } : r;
  },
});
const { createBuildingModel, defs, DESIGNS } = await import('../../src/three/buildings.js');
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const palette = Object.fromEntries(['matte', 'metal', 'glow'].map((k) => [k, Object.assign(new THREE.MeshStandardMaterial(), { name: k })]));

const places = {};
for (const faction of ['human', 'orc', 'elf']) {
  for (const type of Object.keys(DESIGNS[faction])) {
    const model = createBuildingModel(type, 0, palette, faction);
    const group = model.group || model;
    group.updateMatrixWorld(true);
    const parts = [];
    group.traverse((m) => {
      if (!m.isMesh) return;
      const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld);
      const gun = m.parent !== group; // it turns on its tower
      parts.push({ name: m.name || (gun ? (m.material.name === 'metal' ? 'gunmetal' : 'gun') : 'part'), material: m.material.name, at: m.getWorldPosition(new THREE.Vector3()).toArray(), position: Array.from(g.attributes.position.array, (v) => +v.toFixed(5)), color: Array.from(g.attributes.color.array, (v) => +v.toFixed(4)) });
    });
    const def = defs.get(`${faction}:${type}:0`);
    const { fires, chimneys, torches, forge, runes, lamps, brews, lanterns } = def.fx;
    places[`${faction}_${type}`] = { height: def.height, fires, chimneys, torches, forge: forge || null, runes, lamps, brews, lanterns, muzzle: def.muzzle || null, stroke: def.stroke || 0 };
    writeFileSync(`${out}/${faction}_${type}.json`, JSON.stringify({ parts }));
    console.log(faction, type, parts.map((p) => `${p.name}/${p.material} ${p.position.length / 9}`).join(', '));
  }
}
writeFileSync(new URL('../data/buildings.json', import.meta.url), JSON.stringify(places, null, 1));
