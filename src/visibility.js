// What the player at this screen is allowed to see, shared by every renderer.

import { NEUTRAL } from './config.js';

export function isEntityVisible(game, e) {
  if (e.dead || e.hidden) return false;
  if (game.seeAll || game.isAlly(e.owner, game.localPlayer)) return true;
  if (!game.makesOut(game.localPlayer, e)) return false;
  if (game.revealMap) return true;
  if (e.kind === 'building') {
    if (e.owner === NEUTRAL) return game.fog.rectExplored(e.rect());
    return !!(e.seenBy & (1 << game.localPlayer));
  }
  return game.fog.isVisible(e.tx, e.ty) || game.isExposed(e.owner);
}
