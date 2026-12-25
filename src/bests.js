// The best results on maps that count something, such as the waves of The Long
// Night, and the shortest times for the battles of the day. Kept in the browser,
// for each map and level.

const KEY = 'ironvale.bests';

function read() {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || '{}');
    return all && typeof all === 'object' && !Array.isArray(all) ? all : {};
  } catch {
    return {};
  }
}

/** The best result so far on a map: a number, or null. */
export function bestOf(map, level = 'any') {
  const n = Object.hasOwn(read(), map) ? read()[map]?.[level] : null;
  return Number.isFinite(n) ? n : null;
}

/** On how many maps whose id begins like this there is a result. */
export function countOf(prefix) {
  return Object.keys(read()).filter((id) => id.startsWith(prefix)).length;
}

/** Puts down a result; more is better unless it is a `time`. Returns the best there was before it, or null. */
export function noteResult(map, value, level = 'any', { time = false } = {}) {
  const before = bestOf(map, level);
  if (before === null || (time ? value < before : value > before)) {
    const all = read();
    all[map] = { ...(Object.hasOwn(all, map) ? all[map] : {}), [level]: value };
    try {
      localStorage.setItem(KEY, JSON.stringify(all));
    } catch {
      // No room: it was a good run all the same.
    }
  }
  return before;
}
