// The maps on the "Special maps" screen: the ones that come with the game and
// the player's own from the map editor or from files, kept in the browser.

import { cannonRun } from './maps/cannon-run.js';
import { lastStand } from './maps/last-stand.js';
import { longNight } from './maps/long-night.js';
import { siege } from './maps/siege.js';

const KEY = 'ironvale.maps';

const BUILT_IN = [
  { id: 'cannon-run', ...cannonRun },
  { id: 'last-stand', ...lastStand },
  { id: 'long-night', ...longNight },
  { id: 'siege', ...siege },
];

function own() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list.filter((m) => m && m.scenario) : [];
  } catch {
    return [];
  }
}

function store(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/** Every map as { id, name, description, own, levels, make() -> scenario }; with `levels` it can be played on each of them. */
export function allMaps() {
  return [
    ...BUILT_IN,
    ...own().map(({ id, scenario }) => ({ id, name: scenario.name, description: scenario.description || 'Your own map.', own: true, make: () => scenario })),
  ];
}

/** Adds a map, or replaces the one with the same id. Returns its id, or null if storage is full. */
export function keepMap(scenario, id = null) {
  const list = own();
  const key = id || `own-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
  const at = list.findIndex((m) => m.id === key);
  if (at >= 0) list[at] = { id: key, scenario };
  else list.push({ id: key, scenario });
  return store(list) ? key : null;
}

export function forgetMap(id) {
  store(own().filter((m) => m.id !== id));
}
