// The battle of the day: the date picks the land, the sides and the map, so everybody
// who plays on the same day gets the same battle. Only the level is left to choose.
// Everything here happens before a game begins; the rules know nothing about it.

import { DIFFICULTY, FACTIONS, SEASONS } from './config.js';
import { LANDS } from './lands.js';
import { skirmish } from './skirmish.js';
import { mulberry32 } from './util.js';

const PREFIX = 'day-';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WHERE = { mainland: 'in open country', river: 'across a river', lake: 'around a lake', forest: 'in the deep woods', mountains: 'on both sides of a ridge', islands: 'between islands' };
const WHEN = { summer: 'in summer', winter: 'in winter', wastes: 'in the wastes' };
const AGAINST = { 1: 'against one enemy', 2: 'against two enemies', team: 'with an ally against two' };

/** The id of a day's battle, such as `day-2026-12-24`, by the clock on the wall. */
export function dayId(date = new Date()) {
  const two = (n) => String(n).padStart(2, '0');
  return `${PREFIX}${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export const isDay = (id) => typeof id === 'string' && /^day-\d{4}-(0[1-9]|1[0-2])-\d\d$/.test(id);

/** What is played on a day: `seed`, the `choices` for `skirmish()`, the date as words and a line about it. */
export function battleOf(id) {
  let hash = 2166136261;
  for (const c of id) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619) >>> 0;
  const rng = mulberry32(hash);
  const choices = {
    faction: rng.pick(Object.keys(FACTIONS)),
    map: rng.pick(Object.keys(LANDS)),
    season: rng.pick(Object.keys(SEASONS)),
    opponents: rng.pick([1, 1, 2, 'team']),
    heroes: rng() < 0.4,
    mapSize: 'medium',
    stock: rng.pick(['low', 'low', 'medium']),
  };
  choices.foe = rng.pick(Object.keys(FACTIONS).filter((side) => side !== choices.faction));
  const [, month, day] = id.slice(PREFIX.length).split('-').map(Number);
  const about = `${FACTIONS[choices.faction].name} ${AGAINST[choices.opponents]} ${WHERE[choices.map]}, ${WHEN[choices.season]}${choices.heroes ? ', with heroes' : ''}`;
  return { seed: rng.int(1, 2 ** 31 - 2), choices, date: `${MONTHS[month - 1]} ${day}`, about };
}

/** Options for `new Game()` and a `label`, for a day's battle on a level. */
export function dailyBattle(id, difficulty) {
  const { seed, choices, date } = battleOf(id);
  return { ...skirmish({ ...choices, difficulty }), seed, label: `Battle of the day, ${date}, ${DIFFICULTY[difficulty].label.toLowerCase()}` };
}
