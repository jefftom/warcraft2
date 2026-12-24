// A number for the balance data. Two computers can only play together, and a
// replay can only be watched, if they share the same rules. (Changes to the
// code of the simulation raise PROTOCOL in protocol.js instead.)

import { UNITS, BUILDINGS, RESEARCH, SPELLS, FACTIONS, PROJECTILES } from './config.js';

export const RULES = (() => {
  let h = 5381;
  for (const c of JSON.stringify([UNITS, BUILDINGS, RESEARCH, SPELLS, FACTIONS, PROJECTILES])) h = (Math.imul(h, 33) ^ c.charCodeAt(0)) >>> 0;
  return h;
})();
