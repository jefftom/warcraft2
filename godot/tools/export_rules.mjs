// Writes the balance numbers of src/config.js to godot/data/rules.json, so that both
// games play by the same ones:   node godot/tools/export_rules.mjs
import { writeFileSync } from 'node:fs';
import * as C from '../../src/config.js';

const numbers = {};
for (const k of ['TILE', 'CARRY_AMOUNT', 'TREE_WOOD', 'MINE_GOLD', 'MINE_TIME', 'CHOP_TIME', 'KNOCK_TIME', 'REPAIR_HP', 'REPAIR_PRICE', 'DEPOSIT_TIME', 'MAX_FOOD', 'MAX_QUEUE', 'HISTORY_EVERY', 'PATCH_OIL', 'PUMP_TIME', 'ADRIFT', 'BLOOM_HEAL', 'MANA_REGEN', 'LORE_MANA', 'MAP_SIZE']) numbers[k] = C[k];
const factions = {};
for (const id of ['human', 'orc', 'elf']) factions[id] = { name: C.FACTIONS[id].name, ...C.defsOf(id) };
const data = {
  numbers,
  trade: C.TRADE,
  start: C.START_RESOURCES,
  factions,
  projectiles: C.PROJECTILES,
  spells: C.SPELLS,
  seasons: C.SEASONS,
  taleLevels: C.TALE_LEVELS,
  buildMenus: [C.BUILD_MENU, C.BUILD_MENU_2],
  difficulty: C.DIFFICULTY,
  teamColors: C.TEAM_COLORS,
};
// JSON knows no Infinity.
writeFileSync(new URL('../data/rules.json', import.meta.url), JSON.stringify(data, (k, v) => (v === Infinity ? 1e300 : v), 1));
