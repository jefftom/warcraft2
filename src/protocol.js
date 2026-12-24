// What the game client and the relay server (server/relay.js) agree on.
//
// Network games run in lockstep: every computer runs the whole game and only
// orders are sent. Time is cut into turns of TURN_TICKS ticks. Orders given
// during turn n run at the start of turn n + DELAY, on every computer, and
// nobody starts a turn before the server has collected everyone's orders for it.

export const PROTOCOL = 4;
export const TURN_TICKS = 6;
export const DELAY = 2;
export const SUM_EVERY = 10; // turns between checksums
export const MAX_SEATS = 4;
export const SPEEDS = [0.75, 1, 1.5];
export const MAP_SIZES = [64, 80, 96, 128];
export const LANDS = ['mainland', 'islands']; // the kinds of random map
export const sizesOf = (land) => (land === 'islands' ? [96, 128] : MAP_SIZES); // smaller islands would run into each other
