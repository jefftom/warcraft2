// Writes the hand-made maps, those of the three stories and the others, to data/maps, and
// the stories' words to data/story.json:   node godot/tools/export_maps.mjs
import { writeFileSync } from 'node:fs';
import { checkScenario } from '../../src/scenario.js';
import { CAMPAIGNS, LINES } from '../../src/campaign/story.js';
import { humanMissions } from '../../src/campaign/humans.js';
import { orcMissions } from '../../src/campaign/orcs.js';
import { looseMissions } from '../../src/campaign/loose.js';
globalThis.localStorage ??= { getItem: () => null };
import { SPEAKERS } from '../../src/triggers.js';
import { TALE_LEVELS } from '../../src/config.js';
import * as M from '../../src/maps.js';

const data = new URL('../data/', import.meta.url);
const save = (id, raw) => {
  const { scenario, problems } = checkScenario(raw);
  if (problems.length) throw new Error(`${id}: ${problems.join(' ')}`);
  writeFileSync(new URL(`maps/${id}.json`, data), JSON.stringify(scenario));
};
for (const [id, make] of Object.entries({ ...humanMissions, ...orcMissions, ...looseMissions })) save(id, make());
const list = M.allMaps();
for (const m of list) save(m.id, m.make());
const maps = list.map(({ id, name, description, levels }) => ({ id, name, description, levels: !!levels }));
writeFileSync(new URL('story.json', data), JSON.stringify({ campaigns: CAMPAIGNS, lines: LINES, speakers: SPEAKERS, maps, levels: TALE_LEVELS }, null, 1));
