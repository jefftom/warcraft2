// What the title screen's choices make of a quick game: who plays, how large
// the map is and what everybody starts with. (The rules never read this file.)

import { DIFFICULTY, FACTIONS } from './config.js';

export const STOCKS = {
  low: {}, // the usual, see START_RESOURCES
  medium: { gold: 2000, wood: 1000, oil: 300 },
  high: { gold: 6000, wood: 3000, oil: 1000 },
};

// How much smaller or larger than usual a side of the map is.
export const SIZES = { small: -16, medium: 0, large: 32 };

/** 1 to 3 enemies, each for themselves, or 'team': an ally and you against two. */
export const OPPONENTS = [1, 2, 3, 'team'];

/** @returns {object} options for `new Game()`, and `label`, a name for the battle */
export function skirmish({ faction, opponents, map, mapSize, stock, difficulty }) {
  const other = faction === 'human' ? 'orc' : 'human';
  const start = STOCKS[stock];
  const ai = (side, more) => ({ faction: side, controller: 'ai', difficulty, ...start, ...more });
  const players = [{ name: 'You', faction, ...start }];
  if (opponents === 'team') {
    // Allies start in neighbouring corners.
    players[0].team = 0;
    players.push(ai(other, { team: 1 }), ai(faction, { team: 0 }), ai(faction, { team: 1 }));
  } else {
    for (let i = 0; i < opponents; i++) players.push(ai(i % 2 ? faction : other, opponents === 1 ? { name: 'Enemy' } : {}));
  }
  const islands = map === 'islands';
  const usual = islands || players.length > 2 ? 96 : 80;
  const against = { 1: 'against one enemy', 2: 'against two enemies', 3: 'against three enemies', team: 'and an ally against two' }[opponents];
  return {
    difficulty,
    players,
    map,
    mapSize: usual + SIZES[mapSize],
    label: `${islands ? 'Islands, ' : ''}${FACTIONS[faction].name} ${against}, ${DIFFICULTY[difficulty].label.toLowerCase()}`,
  };
}
