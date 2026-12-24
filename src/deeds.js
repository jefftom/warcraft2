// Deeds: small feats that are worth remembering, in the campaign, in quick
// battles and along the way. They look at a game from outside and never change it,
// so nothing here has to be saved with a game or agreed on over the network.

import { HISTORY_EVERY } from './config.js';

const SOLDIERS = ['footman', 'archer', 'knight', 'catapult', 'barrow', 'flyer', 'caster'];

const mine = (f, test) => f.game.units.filter((u) => u.owner === f.me && !u.dead && test(u));
const hard = (f) => f.game.difficulty === 'hard';
const quick = (f) => f.won && f.kind === 'quick';

/** Whether your army was once worth less than half of the strongest enemy's, after the first few minutes. */
function wasBehind({ game, me }) {
  const { team, history } = game.players[me];
  const foes = game.players.filter((p) => p.team !== team);
  return history.army.some((own, i) => (i + 1) * HISTORY_EVERY > 300 && foes.some((p) => p.history.army[i] >= 500 && own * 2 < p.history.army[i]));
}

/**
 * Every deed: id, group, name, text, and one of
 *   end(facts)   asked once, when a battle is over
 *   now(facts)   asked every few seconds during a battle
 *   goal         done when `count(id)` was called so many times, over all battles
 * A deed with none of them is given by hand, with `earn(id)`.
 *
 * Facts: { game, me, won, kind, view, foes, allies, map, result }. `kind` is 'mission', 'quick',
 * 'net' or 'map'; `foes` and `allies` are the players on either side.
 */
export const DEEDS = [
  { id: 'coast', group: 'The story', name: 'Quiet on the coast', text: 'Finish the story of the Shore Guard.' },
  { id: 'dry', group: 'The story', name: 'Dry feet at last', text: 'Finish the story of the Drowned Clans.' },
  { id: 'loose', group: 'The story', name: 'Nothing left in the box', text: 'Finish Loose Pieces, the last story.' },
  { id: 'hardway', group: 'The story', name: 'The hard way', text: 'Win a mission on Hard.', end: (f) => f.won && f.kind === 'mission' && hard(f) },

  { id: 'place', group: 'Battles', name: 'A place of your own', text: 'Win a quick battle.', end: quick },
  { id: 'evergreen', group: 'Battles', name: 'Evergreen', text: 'Win a quick battle with the elves.', end: (f) => quick(f) && f.game.players[f.me].faction === 'elf' },
  { id: 'nomercy', group: 'Battles', name: 'No mercy asked', text: 'Win a quick battle on Hard.', end: (f) => quick(f) && hard(f) },
  { id: 'three', group: 'Battles', name: 'Three against one', text: 'Beat three enemies at once, all by yourself.', end: (f) => quick(f) && f.foes.length >= 3 && !f.allies.length },
  { id: 'side', group: 'Battles', name: 'Side by side', text: 'Win a battle together with an ally who is still standing at the end.', end: (f) => f.won && (f.kind === 'quick' || f.kind === 'net') && f.allies.some((p) => !p.defeated) },
  { id: 'waves', group: 'Battles', name: 'Ruler of the waves', text: 'Win a quick battle on islands.', end: (f) => quick(f) && f.islands },
  { id: 'dark', group: 'Battles', name: 'Home before dark', text: 'Win a quick battle on Normal or Hard in less than 15 minutes.', end: (f) => quick(f) && f.game.difficulty !== 'easy' && f.game.time < 15 * 60 },
  { id: 'odds', group: 'Battles', name: 'Against the odds', text: "Win a quick battle after an enemy's army was worth twice as much as yours.", end: (f) => quick(f) && wasBehind(f) },
  { id: 'supper', group: 'Battles', name: 'All home for supper', text: 'Win a battle or a mission without losing anybody.', end: (f) => f.won && f.kind !== 'map' && !f.game.players[f.me].stats.unitsLost },
  { id: 'bed', group: 'Battles', name: 'Under the bed', text: 'Win a quick battle on the bedroom floor.', end: (f) => quick(f) && f.view === 'bedroom' },
  { id: 'halfnight', group: 'Battles', name: 'Still awake', text: 'Hold off 15 waves in The Long Night.', end: (f) => f.map === 'long-night' && f.result >= 15 },
  { id: 'dawn', group: 'Battles', name: 'Good morning', text: 'See the dawn in The Long Night.', end: (f) => f.map === 'long-night' && f.won },
  { id: 'siege', group: 'Battles', name: 'Nobody home', text: 'Take the Stronghold in The Siege.', end: (f) => f.map === 'siege' && f.won },
  { id: 'spare', group: 'Battles', name: 'Before the tea gets cold', text: 'Take the Stronghold in The Siege on Normal or Hard with 18 minutes to spare.', end: (f) => f.map === 'siege' && f.won && f.game.difficulty !== 'easy' && f.result >= 18 },
  { id: 'daily', group: 'Battles', name: 'Fresh every morning', text: 'Win a battle of the day.', end: (f) => quick(f) && !!f.map?.startsWith('day-') },
  { id: 'friends', group: 'Battles', name: 'Good company', text: 'See a battle against or with a friend through to the end.', end: (f) => f.kind === 'net' },

  { id: 'pockets', group: 'Along the way', name: 'Deep pockets', text: 'Mine 15,000 gold in one battle.', now: (f) => f.game.players[f.me].stats.goldMined >= 15000 },
  { id: 'keep', group: 'Along the way', name: 'A room with a view', text: 'Raise a Keep, a Stronghold or a Crown Oak.', now: (f) => f.game.buildings.some((b) => b.type === 'townhall' && b.owner === f.me && !b.dead && b.tier === 2) },
  { id: 'table', group: 'Along the way', name: 'A long supper table', text: 'Feed 80 at the same time.', now: (f) => f.game.players[f.me].food >= 80 },
  { id: 'learned', group: 'Along the way', name: 'Nothing left to learn', text: 'Finish all the research there is in one battle.', now: (f) => Object.entries(f.game.defs(f.me).research).every(([id, r]) => f.game.players[f.me].upgrades[id] >= r.levels.length) },
  { id: 'toybox', group: 'Along the way', name: 'The whole toy box', text: 'Have one of every soldier at the same time: on foot, at a distance, mounted, with a catapult, with powder, in the air and with a spell.', now: (f) => SOLDIERS.every((type) => mine(f, (u) => u.type === type).length) },
  { id: 'fleet', group: 'Along the way', name: 'Half the forest afloat', text: 'Have ten warships at the same time.', now: (f) => mine(f, (u) => u.moves === 'sea' && u.isMilitary).length >= 10 },
  { id: 'quack', group: 'Along the way', name: 'Quack', text: 'Turn 25 enemies into rubber ducks.', goal: 25 },
  { id: 'tight', group: 'Along the way', name: 'Sleep tight', text: 'Sing 15 lullabies.', goal: 15 },
  { id: 'fuse', group: 'Along the way', name: 'Stand well back', text: 'Set off 20 kegs.', goal: 20 },
  { id: 'hindsight', group: 'Along the way', name: 'Hindsight', text: 'Watch one of your battles again.' },
  { id: 'maker', group: 'Along the way', name: 'A world in an afternoon', text: 'Play on a map that you made.' },
];

const BY_ID = Object.fromEntries(DEEDS.map((d) => [d.id, d]));
const STORE = 'ironvale.deeds';

/** What a deed may want to know about a battle. */
export function factsOf(game, me, { won = false, mission, net, view, islands = false, map = null } = {}) {
  const own = game.players[me];
  const others = game.players.filter((p) => p.id !== me && p.controller !== 'none' && p.controller !== 'idle');
  return {
    game,
    me,
    won,
    view,
    islands,
    map, // the id of a special map or of a day's battle
    result: game.triggers?.result(me)?.value ?? 0,
    kind: mission ? 'mission' : net ? 'net' : game.triggers ? 'map' : 'quick',
    foes: others.filter((p) => p.team !== own.team),
    allies: others.filter((p) => p.team === own.team),
  };
}

/** The deeds of whoever plays in this browser. `onEarn(deed)` is called for each new one. */
export class DeedBook {
  constructor(onEarn = () => {}, storage = globalThis.localStorage) {
    this.onEarn = onEarn;
    this.storage = storage;
    this.done = {}; // id: when
    this.counts = {}; // id: how often
    try {
      const { done, counts } = JSON.parse(storage.getItem(STORE) || '{}');
      for (const d of DEEDS) {
        if (done?.[d.id]) this.done[d.id] = Number(done[d.id]) || 1;
        if (d.goal && counts?.[d.id] > 0) this.counts[d.id] = Math.min(d.goal, Math.floor(counts[d.id]) || 0);
      }
    } catch {
      // Storage is unavailable or damaged: start afresh.
    }
  }

  get total() {
    return Object.keys(this.done).length;
  }

  write() {
    try {
      this.storage.setItem(STORE, JSON.stringify({ done: this.done, counts: this.counts }));
    } catch {
      // They count until the page is closed.
    }
  }

  /** Returns whether this is new. A quiet one is put down without telling anybody. */
  earn(id, quiet = false) {
    if (this.done[id]) return false;
    this.done[id] = Date.now();
    this.write();
    if (!quiet) this.onEarn(BY_ID[id]);
    return true;
  }

  count(id) {
    if (this.done[id]) return;
    this.counts[id] = (this.counts[id] || 0) + 1;
    if (this.counts[id] >= BY_ID[id].goal) this.earn(id);
    else this.write();
  }

  /** Looks for deeds done in a running battle. */
  look(facts) {
    // Hand-made maps can hand out anything.
    if (facts.kind === 'map') return;
    for (const d of DEEDS) if (d.now && !this.done[d.id] && d.now(facts)) this.earn(d.id);
  }

  /** Looks for deeds once a battle is over. */
  finish(facts) {
    this.look(facts);
    for (const d of DEEDS) if (d.end && !this.done[d.id] && d.end(facts)) this.earn(d.id);
  }
}
