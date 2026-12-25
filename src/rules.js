// A number for the balance data. Two computers can only play together, and a
// replay can only be watched, if they share the same rules. (Changes to the
// code of the simulation raise PROTOCOL in protocol.js instead.)

import * as config from './config.js';

const LOOKS = ['TEAM_COLORS']; // these may differ from one screen to the next

export const RULES = (() => {
  let h = 5381;
  const names = Object.keys(config).filter((name) => typeof config[name] !== 'function' && !LOOKS.includes(name));
  for (const c of JSON.stringify(names.sort().map((name) => [name, config[name]]))) h = (Math.imul(h, 33) ^ c.charCodeAt(0)) >>> 0;
  return h;
})();
