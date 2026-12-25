// Saved games in the browser's storage: one automatic slot and a few of the
// player's own.

import { loadGame, saveGame } from './save.js';
import { dropOldestReplay } from './replays.js';

const PREFIX = 'ironvale.save.';
export const SLOTS = ['1', '2', '3', '4', '5'];

/** { slot, when, label, time, mission, map } for each saved game, newest first. */
export function listSaves() {
  const out = [];
  for (const slot of ['auto', ...SLOTS]) {
    try {
      const raw = localStorage.getItem(PREFIX + slot);
      if (!raw) continue;
      // The heading comes first in the file, so there is no need to parse it all.
      const end = raw.indexOf('\n');
      out.push({ slot, ...JSON.parse(raw.slice(0, end)) });
    } catch {
      // Storage is unavailable or this one is damaged; show the others.
    }
  }
  return out.sort((a, b) => b.when - a.when);
}

/**
 * Keeps a game along with its name and the id of its mission or special map.
 * Returns false if the browser refused, for example because storage is full.
 */
export function writeSave(slot, game, { label, mission, map }) {
  const text = `${JSON.stringify({ when: Date.now(), label, time: game.time, mission, map })}\n${JSON.stringify(saveGame(game))}`;
  do {
    try {
      localStorage.setItem(PREFIX + slot, text);
      return true;
    } catch {
      // No room: old replays matter less than this.
    }
  } while (dropOldestReplay());
  return false;
}

/** Throws with a message for the player if the slot can't be read. */
export function readSave(slot) {
  const raw = localStorage.getItem(PREFIX + slot);
  if (!raw) throw new Error('That saved game is gone.');
  let data;
  try {
    data = JSON.parse(raw.slice(raw.indexOf('\n') + 1));
  } catch {
    throw new Error('That saved game is damaged.');
  }
  return loadGame(data);
}

export function removeSave(slot) {
  try {
    localStorage.removeItem(PREFIX + slot);
  } catch {
    // Nothing to remove.
  }
}
