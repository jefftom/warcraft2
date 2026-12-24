// What the title screen's choices make of a quick game: who plays, how large
// the map is and what everybody starts with. (The rules never read this file.)

import { DIFFICULTY, FACTIONS } from './config.js';
import { LANDS } from './lands.js';

export const STOCKS = {
  low: {}, // the usual, see START_RESOURCES
  medium: { gold: 2000, wood: 1000, oil: 300 },
  high: { gold: 6000, wood: 3000, oil: 1000 },
};

// How much smaller or larger than usual a side of the map is.
export const SIZES = { small: -16, medium: 0, large: 32 };

/** 1 to 3 enemies, each for themselves, or 'team': an ally and you against two. */
export const OPPONENTS = [1, 2, 3, 'team'];

// Who leads the armies when the computer plays them all.
const LEADERS = { human: ['Duchess Orla', 'Baron Wick'], orc: ['Chief Grumbold', 'Old Snagga'], elf: ['Lady Marigold', 'Dame Sorrel'] };

/**
 * What the choices come to. With 'watch' in place of a side, the computer plays everybody.
 * `foe` is the side of the first enemy, or 'any'. The other sides follow, so that three
 * armies are always three different ones. `rng` decides what was left open.
 * @returns {object} options for `new Game()`, and `label`, a name for the battle
 */
export function skirmish({ faction, foe = 'any', opponents, map, mapSize, stock, difficulty, season, heroes = false }, rng = () => 0) {
  const watch = faction === 'watch';
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const sides = Object.keys(FACTIONS);
  if (watch) faction = pick(sides);
  if (!sides.includes(foe)) foe = pick(sides.filter((side) => side !== faction));
  const third = sides.find((side) => side !== faction && side !== foe);
  const start = STOCKS[stock];
  const ai = (side, more) => ({ faction: side, controller: 'ai', difficulty, ...start, ...more });
  const players = [{ name: 'You', faction, ...start }];
  if (opponents === 'team') {
    // Allies start in neighbouring corners.
    players[0].team = 0;
    players.push(ai(foe, { team: 1 }), ai(third, { team: 0 }), ai(faction, { team: 1 }));
  } else {
    for (let i = 0; i < opponents; i++) players.push(ai([foe, third, faction][i], opponents === 1 ? { name: 'Enemy' } : {}));
  }
  if (watch) {
    players[0] = ai(faction, players[0].team === undefined ? {} : { team: players[0].team });
    const names = structuredClone(LEADERS);
    for (const p of players) p.name = names[p.faction].shift();
  }
  const islands = map === 'islands';
  const usual = islands || players.length > 2 ? 96 : 80;
  const against = { 1: 'against one enemy', 2: 'against two enemies', 3: 'against three enemies', team: 'and an ally against two' }[opponents];
  const who = watch ? `${opponents === 'team' ? 'Two against two' : ['', 'Two', 'Three', 'Four'][opponents] + ' armies'}` : `${FACTIONS[faction].name} ${against}`;
  return {
    difficulty,
    players,
    map,
    season,
    heroes: !!heroes,
    mapSize: usual + SIZES[mapSize],
    label: `${map === 'mainland' ? '' : `${LANDS[map].label}, `}${who}, ${DIFFICULTY[difficulty].label.toLowerCase()}${heroes ? ', with heroes' : ''}`,
  };
}
