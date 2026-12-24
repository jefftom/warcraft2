// What the game client and the relay server (server/relay.js) agree on.
//
// Network games run in lockstep: every computer runs the whole game and only
// orders are sent. Time is cut into turns of TURN_TICKS ticks. Orders given
// during turn n run at the start of turn n + DELAY, on every computer, and
// nobody starts a turn before the server has collected everyone's orders for it.
//
// If a player's connection breaks, the server can't go on for more than DELAY turns
// anyway. It waits, and the player's page connects again with the key it got at the
// start ('back'), says which turn it heard last, and sends its latest orders again.
//
// Whoever comes back later, or from a page that was loaded anew, gets a copy of the
// host's game: the next turn carries `back` with the player's number, the host sends
// the game as it stood when that turn began, and the player goes on from there.

export const PROTOCOL = 24;
export const TURN_TICKS = 6;
export const DELAY = 2;
export const SUM_EVERY = 10; // turns between checksums
export const MAX_SEATS = 4;
export const AWAY_MS = 30_000; // how long the others wait for somebody whose connection broke
export const CLOSED_MS = 10_000; // and for somebody who closed the page or loads it anew
export const SPEEDS = [0.75, 1, 1.5];
export const MAP_SIZES = [64, 80, 96, 128];
export const sizesOf = (land) => (land === 'islands' ? [96, 128] : MAP_SIZES); // smaller islands would run into each other
