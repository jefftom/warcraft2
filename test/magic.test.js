import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { BUILDINGS, CARRY_AMOUNT, ENEMY, LORE_MANA, PLAYER, SPELLS, UNITS } from '../src/config.js';
import { checksum, loadGame, saveGame } from '../src/save.js';
import { run, runUntil } from './helpers.js';

/** Open ground in the middle of nowhere, with nobody else around. */
function field(factions = ['human', 'orc']) {
  const g = new Game({ seed: 7, ai: false, players: factions.map((faction) => ({ faction, controller: 'human' })) });
  g.elimination = false;
  for (const u of [...g.units]) g.kill(u);
  g.cleanup();
  for (const p of g.players) p.stats.unitsLost = 0;
  const { w, h } = g.map;
  let spot = null;
  for (let y = 12; y < h - 24 && !spot; y++) {
    for (let x = 12; x < w - 24 && !spot; x++) {
      let clear = true;
      for (let j = -6; j <= 6 && clear; j++) for (let i = -6; i <= 6 && clear; i++) clear = g.isPassable(x + i, y + j);
      if (clear) spot = { x, y };
    }
  }
  assert.ok(spot, 'there is open ground');
  return { g, ...spot };
}

function rich(g, owner = PLAYER) {
  Object.assign(g.players[owner], { gold: 5000, wood: 5000 });
}

const cast = (g, u, spell, x, y, target) => g.issue(u.owner, { t: 'cast', ids: [u.id], spell, x, y, target: target ? target.id : 0 });

test('a town hall becomes a keep, which brings in more gold and opens the way to casters', () => {
  const g = new Game({ seed: 7, ai: false });
  rich(g);
  const hall = g.buildings.find((b) => b.owner === PLAYER && b.type === 'townhall');
  assert.equal(g.issue(PLAYER, { t: 'keep', id: hall.id }), false, 'needs a barracks and a lumber mill');
  g.addBuilding('barracks', PLAYER, hall.x + 8, hall.y + 1);
  g.addBuilding('lumbermill', PLAYER, hall.x + 1, hall.y + 8);
  assert.notDeepEqual(g.missingRequirements(PLAYER, BUILDINGS.sanctum.requires), []);
  assert.equal(g.issue(ENEMY, { t: 'keep', id: hall.id }), false, "nobody orders another player's hall about");
  const before = g.players[PLAYER].gold;
  assert.ok(g.issue(PLAYER, { t: 'keep', id: hall.id }));
  assert.equal(g.issue(PLAYER, { t: 'keep', id: hall.id }), false, 'only once');
  g.issue(PLAYER, { t: 'cancel', id: hall.id, index: 0 });
  assert.equal(g.players[PLAYER].gold, before, 'the money comes back');
  assert.ok(g.issue(PLAYER, { t: 'keep', id: hall.id }));
  hall.hp -= 100;
  assert.ok(runUntil(g, () => hall.tier === 2, 90));
  assert.equal(hall.def.name, 'Keep');
  assert.equal(hall.maxHp, BUILDINGS.townhall.keep.hp);
  assert.equal(hall.hp, hall.maxHp - 100, 'the damage stays');
  assert.deepEqual(g.missingRequirements(PLAYER, BUILDINGS.sanctum.requires), []);

  const worker = g.units.find((u) => u.owner === PLAYER && u.isWorker);
  const mine = g.buildings.find((b) => b.type === 'goldmine');
  g.issue(PLAYER, { t: 'gold', ids: [worker.id], x: mine.x, y: mine.y, target: mine.id });
  const gold = g.players[PLAYER].gold;
  assert.ok(runUntil(g, () => g.players[PLAYER].gold > gold, 120));
  assert.equal(g.players[PLAYER].gold, gold + CARRY_AMOUNT * 1.2, 'a fifth more per load');

  const again = loadGame(JSON.parse(JSON.stringify(saveGame(g))));
  assert.equal(checksum(again), checksum(g));
  assert.equal(again.get(hall.id).def.name, 'Keep');
});

test('mages mend wounded friends unasked, and mana limits how often', () => {
  const { g, x, y } = field();
  const mage = g.addUnit('caster', PLAYER, x, y);
  const hurt = g.addUnit('footman', PLAYER, x + 3, y);
  hurt.hp = 5;
  mage.mana = SPELLS.mend.mana;
  run(g, 1);
  assert.equal(Math.floor(hurt.hp), 5 + SPELLS.mend.heal);
  assert.ok(mage.mana < SPELLS.mend.mana);
  run(g, 5);
  assert.ok(hurt.hp < hurt.maxHp, 'out of mana');
  run(g, 25);
  assert.equal(hurt.hp, hurt.maxHp);
  g.players[PLAYER].upgrades.lore = 2;
  run(g, 120);
  assert.equal(mage.mana, UNITS.caster.mana * LORE_MANA, 'lore gives more room for mana');
});

test('an enemy turned into a duck neither fights nor resists, and changes back', () => {
  const { g, x, y } = field();
  const mage = g.addUnit('caster', PLAYER, x, y);
  const foe = g.addUnit('knight', ENEMY, x + 4, y);
  const bait = g.addUnit('footman', PLAYER, x + 5, y);
  mage.setOrder(g, { type: 'hold', target: 0 });
  mage.peaceful = bait.peaceful = true;
  mage.mana = 120;
  assert.ok(g.armorOf(foe) > 0);
  assert.ok(cast(g, mage, 'duck', foe.tx, foe.ty, foe));
  assert.ok(runUntil(g, () => foe.isDuck, 3));
  assert.equal(g.armorOf(foe), 0);
  const { hp } = bait;
  run(g, 8);
  assert.equal(bait.hp, hp, 'ducks do not bite');
  run(g, 6);
  assert.ok(!foe.isDuck);
  assert.ok(bait.hp < hp, 'the knight is back');
  const hero = g.addUnit('champion', ENEMY, x, y + 4);
  mage.mana = 120;
  assert.equal(cast(g, mage, 'duck', hero.tx, hero.ty, hero), false, 'heroes are too proud');
  assert.equal(cast(g, mage, 'mend', hero.tx, hero.ty, hero), false, 'enemies are not mended');
  mage.buff = { kind: 'duck', t: 5 };
  assert.equal(cast(g, mage, 'duck', foe.tx, foe.ty, foe), false, 'a duck casts nothing');
});

test('raised bones fight for a while and fall apart, without counting as losses', () => {
  const { g, x, y } = field(['orc', 'human']);
  const witch = g.addUnit('caster', PLAYER, x, y);
  witch.mana = 120;
  assert.ok(cast(g, witch, 'bones', x + 2, y));
  assert.ok(runUntil(g, () => g.units.length === 3, 3));
  assert.equal(witch.mana < 65, true);
  run(g, UNITS.bones.lifetime + 1);
  assert.deepEqual(g.units.map((u) => u.type), ['caster']);
  assert.equal(g.players[PLAYER].stats.unitsLost, 0);
  assert.equal(g.issue(PLAYER, { t: 'cast', ids: [witch.id], spell: 'constructor', x, y }), false);
  assert.equal(g.issue(PLAYER, { t: 'cast', ids: [witch.id], spell: 'mend', x, y }), false, "the other side's spell");
});

test('the great spells have to be learned, and hit only enemies', () => {
  const { g, x, y } = field(['orc', 'human']);
  const witch = g.addUnit('caster', PLAYER, x, y);
  const friend = g.addUnit('footman', PLAYER, x + 4, y + 1);
  const foe = g.addUnit('footman', ENEMY, x + 4, y);
  for (const u of [witch, friend, foe]) u.peaceful = true;
  witch.mana = 120;
  assert.equal(cast(g, witch, 'mire', x + 4, y), false);
  g.players[PLAYER].upgrades.lore = 1;
  assert.ok(cast(g, witch, 'mire', x + 4, y));
  assert.ok(runUntil(g, () => foe.buff, 3));
  assert.equal(foe.buff.kind, 'mire');
  assert.equal(friend.buff, null);
  const pace = (u, dx) => {
    g.issue(u.owner, { t: 'move', ids: [u.id], x: u.tx + dx, y: u.ty, target: 0 });
    run(g, 1); // it finishes its last step first
    const from = u.x;
    run(g, 1);
    return Math.abs(u.x - from);
  };
  const slow = pace(foe, -5);
  foe.buff = null;
  const fast = pace(foe, 5);
  assert.ok(fast > slow * 1.6, `bogged down: ${slow} against ${fast}`);

  const mage = g.addUnit('caster', ENEMY, x, y + 3);
  g.players[ENEMY].upgrades.lore = 1;
  mage.mana = 120;
  const { hp } = friend;
  assert.ok(cast(g, mage, 'lightfall', friend.tx, friend.ty));
  assert.ok(runUntil(g, () => friend.dead || friend.hp < hp, 3));
});

test('a computer player gets a keep, a sanctum and casters who use their spells', () => {
  const g = new Game({ seed: 3, players: [{ faction: 'human', controller: 'ai', difficulty: 'hard' }, { faction: 'orc', controller: 'ai', difficulty: 'hard' }] });
  const seen = new Set();
  const { castSpell } = g;
  g.castSpell = function (u, id, ...rest) {
    seen.add(id);
    return castSpell.call(this, u, id, ...rest);
  };
  runUntil(g, () => g.winner !== null || seen.size >= 3, 2400);
  assert.ok(seen.size >= 3, `spells cast: ${[...seen]}`);
});
