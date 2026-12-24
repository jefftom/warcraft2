// The last few games as replays in the browser's storage. They are kept
// without asking and make way for each other, and for saved games.

const PREFIX = 'ironvale.replay.';
const KEEP = 6;

const keys = () => Object.keys(localStorage).filter((k) => k.startsWith(PREFIX));

const heading = (key) => {
  const raw = localStorage.getItem(key);
  return JSON.parse(raw.slice(0, raw.indexOf('\n')));
};

/** { id, when, label, time, result } for each replay, newest first. */
export function listReplays() {
  const out = [];
  try {
    for (const k of keys()) {
      try {
        out.push({ ...heading(k), id: k.slice(PREFIX.length) });
      } catch {
        // Damaged: leave it out.
      }
    }
  } catch {
    // Storage is unavailable.
  }
  return out.sort((a, b) => b.when - a.when);
}

/** Stores a replay under `id`, an earlier version of itself included. Returns false if there is no room. */
export function writeReplay(id, about, data) {
  const text = `${JSON.stringify(about)}\n${JSON.stringify(data)}`;
  const others = listReplays().filter((r) => r.id !== id);
  for (const r of others.splice(KEEP - 1)) removeReplay(r.id);
  for (;;) {
    try {
      localStorage.setItem(PREFIX + id, text);
      return true;
    } catch {
      if (!others.length) return false;
      removeReplay(others.pop().id);
    }
  }
}

/** Throws with a message for the player if it can't be read. */
export function readReplay(id) {
  const raw = localStorage.getItem(PREFIX + id);
  if (!raw) throw new Error('That replay is gone.');
  try {
    return JSON.parse(raw.slice(raw.indexOf('\n') + 1));
  } catch {
    throw new Error('That replay is damaged.');
  }
}

export function removeReplay(id) {
  try {
    localStorage.removeItem(PREFIX + id);
  } catch {
    // Nothing to remove.
  }
}

/** Gives up the oldest replay to make room. Returns false if there is none. */
export function dropOldestReplay() {
  const last = listReplays().at(-1);
  if (last) removeReplay(last.id);
  return !!last;
}
