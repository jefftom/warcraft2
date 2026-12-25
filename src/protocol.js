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

export const PROTOCOL = 26;
export const TURN_TICKS = 6;
export const DELAY = 2;
export const SUM_EVERY = 10; // turns between checksums
export const MAX_SEATS = 4;
export const AWAY_MS = 30_000; // how long the others wait for somebody whose connection broke
export const CLOSED_MS = 10_000; // and for somebody who closed the page or loads it anew
export const SPEEDS = [0.75, 1, 1.5];
export const MAP_SIZES = [64, 80, 96, 128];
/** The port that the Godot version opens for its players, and server/relay.js if it is told no other. */
export const PORT = 8081;
/** Where people meet who aren't on one network: server/meeting. */
export const MEETING = 'wss://kingdoms-of-plastic.southcentralus.cloudapp.azure.com/play';

/**
 * The address of a server from what somebody typed: '10.0.0.5', 'example.com:9000' or a whole
 * address. Null if it is none. The same as Protocol.Address in godot/net.
 */
export function addressOf(typed) {
  const text = typed.trim().replace(/^http/i, 'ws');
  const bare = !text.includes('://');
  let u;
  try {
    u = new URL(bare ? `ws://${text}` : text);
  } catch {
    return null;
  }
  if (!/^wss?:$/.test(u.protocol) || !u.hostname) return null;
  // Whoever gives only a name means the port that the game itself opens.
  if (bare && !u.port && !text.endsWith(':80')) u.port = String(PORT);
  if (u.pathname === '/') u.pathname = '/play';
  return u.href;
}

export const sizesOf = (land) => (land === 'islands' ? [96, 128] : MAP_SIZES); // smaller islands would run into each other
