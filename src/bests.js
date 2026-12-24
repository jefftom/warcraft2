// The best results on maps that count something, such as the waves of The Long
// Night. Kept in the browser, for each map and level; more is always better.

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

/** Puts down a result. Returns the best there was before it, or null. */
export function noteResult(map, value, level = 'any') {
  const before = bestOf(map, level);
  if (before === null || value > before) {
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
