// What only the elves can do: heal what they build, sing people to sleep, and vanish.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLOOM_HEAL, ENEMY, FACTIONS, PLAYER, SPELLS, defsOf } from '../src/config.js';
import { Game } from '../src/game.js';
import { checksum, loadGame, saveGame } from '../src/save.js';
import { skirmish } from '../src/skirmish.js';
import { field, run, runUntil } from './helpers.js';

const cast = (g, u, spell, x, y, target) => g.issue(u.owner, { t: 'cast', ids: [u.id], spell, x, y, target: target ? target.id : 0 });
const copy = (g) => loadGame(JSON.parse(JSON.stringify(saveGame(g))));

function singer(g, x, y) {
  const u = g.addUnit('caster', PLAYER, x, y);
  u.mana = 120;
  g.players[PLAYER].upgrades.lore = 1;
  return u;
}

test('every side has a name of its own for everything', () => {
  const own = ['units', 'buildings', 'research'].flatMap((kind) => Object.keys(defsOf('human')[kind]).map((type) => [kind, type]));
  const shared = ['bones', 'goldmine', 'oilpatch', 'belltower', 'cannon']; // nobody's
  for (const [kind, type] of own) {
    if (shared.includes(type)) continue;
    const names = Object.keys(FACTIONS).map((f) => defsOf(f)[kind][type].name);
    assert.equal(new Set(names).size, names.length, `${kind} ${type}: ${names}`);
  }
  for (const f of Object.keys(FACTIONS)) assert.equal(defsOf(f).units.caster.spells.every((id) => SPELLS[id]), true);
});

test('what elves build heals by itself, but not before it stands', () => {
  const { g, x, y } = field(['elf', 'orc']);
  const oak = g.addBuilding('barracks', PLAYER, x, y);
  const hut = g.addBuilding('barracks', ENEMY, x + 5, y);
  for (const b of [oak, hut]) b.hp = 100;
  run(g, 30);
  assert.equal(Math.round(oak.hp), 100 + 30 * oak.def.mends);
  assert.equal(hut.hp, 100);
  run(g, 700);
  assert.equal(oak.hp, oak.maxHp);
});

test('bark halves what a friend suffers, and songstresses hand it out unasked', () => {
  const { g, x, y } = field(['elf', 'orc']);
  const u = singer(g, x, y);
  const guard = g.addUnit('footman', PLAYER, x + 3, y);
  g.addUnit('footman', ENEMY, x + 4, y);
  assert.ok(runUntil(g, () => guard.buff?.kind === 'guard', 5));
  assert.ok(u.mana < 120);
});

test('a lullaby holds everyone on foot until somebody hurts them', () => {
  const { g, x, y } = field(['elf', 'orc']);
  const u = singer(g, x, y);
  u.setOrder(g, { type: 'hold', target: 0 });
  u.peaceful = true;
  const foes = [0, 1, 2].map((i) => g.addUnit('footman', ENEMY, x + 4, y - 1 + i));
  const hero = g.addUnit('champion', ENEMY, x + 5, y);
  const friend = g.addUnit('footman', PLAYER, x + 4, y - 2);
  friend.peaceful = true;
  for (const f of [...foes, hero]) f.setOrder(g, { type: 'hold', target: 0 });
  assert.ok(cast(g, u, 'lullaby', x + 4, y));
  assert.ok(runUntil(g, () => foes.every((f) => f.isAsleep), 3));
  assert.equal(hero.buff, null, 'heroes have trouble sleeping');
  assert.equal(friend.isAsleep, false);
  hero.peaceful = true;
  const { hp } = friend;
  g.issue(ENEMY, { t: 'move', ids: [foes[1].id], x: x + 5, y: y + 4 });
  run(g, 3);
  assert.equal(friend.hp, hp, 'nobody strikes in their sleep');
  assert.deepEqual([foes[1].tx, foes[1].ty], [x + 4, y], 'or walks');
  assert.equal(checksum(copy(g)), checksum(g));
  friend.peaceful = false;
  g.issue(PLAYER, { t: 'attack', ids: [friend.id], x: foes[0].tx, y: foes[0].ty, target: foes[0].id });
  assert.ok(runUntil(g, () => !foes[0].isAsleep, 3), 'a blow wakes them');
  assert.ok(foes[1].isAsleep && foes[2].isAsleep, 'only the one');
  assert.ok(runUntil(g, () => !foes[2].isAsleep, 8), 'and morning wakes the rest');
  assert.ok(runUntil(g, () => foes[1].ty > y, 3), 'who remember what they were told');
});

test('the hushed are not seen or shot at until they strike, except from a tower', () => {
  const { g, x, y } = field(['elf', 'human']);
  const u = singer(g, x, y);
  const guard = g.addUnit('footman', PLAYER, x + 1, y);
  const foe = g.addUnit('archer', ENEMY, x + 5, y);
  foe.peaceful = u.peaceful = true;
  u.setOrder(g, { type: 'hold', target: 0 });
  guard.setOrder(g, { type: 'hold', target: 0 });
  assert.ok(g.makesOut(ENEMY, guard));
  assert.ok(cast(g, u, 'hush', x, y));
  assert.ok(runUntil(g, () => guard.isHushed && u.isHushed, 3));
  assert.equal(foe.isHushed, false);
  assert.equal(g.makesOut(ENEMY, guard), false);
  assert.equal(g.makesOut(PLAYER, guard), true, 'friends still see them');
  foe.peaceful = false;
  run(g, 3);
  assert.equal(guard.hp, guard.maxHp);
  assert.equal(checksum(copy(g)), checksum(g));
  assert.ok(!g.issue(ENEMY, { t: 'attack', ids: [foe.id], x: guard.tx, y: guard.ty, target: guard.id }) || !foe.order?.target, 'nobody can point at them');
  g.issue(PLAYER, { t: 'attack', ids: [guard.id], x: foe.tx, y: foe.ty, target: foe.id });
  assert.ok(runUntil(g, () => foe.hp < foe.maxHp, 5));
  assert.equal(guard.isHushed, false, 'whoever strikes is seen');
  assert.ok(u.isHushed, 'the others stay hidden');
  g.addBuilding('tower', ENEMY, x - 4, y - 3);
  assert.ok(runUntil(g, () => g.makesOut(ENEMY, u), 1), 'a tower spots them');
});

test('Second Spring: the queen\'s friends recover for a while, and Needle Rain hurts only enemies', () => {
  const { g, x, y } = field(['elf', 'orc']);
  const queen = g.addUnit('champion', PLAYER, x, y);
  const guard = g.addUnit('footman', PLAYER, x + 2, y);
  guard.hp = 5;
  assert.ok(g.issue(PLAYER, { t: 'cast', ids: [queen.id], x: 0, y: 0 }));
  assert.equal(guard.buff.kind, 'bloom');
  run(g, 5);
  assert.equal(Math.round(guard.hp), 5 + 5 * BLOOM_HEAL);
  run(g, 7);
  assert.equal(guard.buff, null);
  const nettle = g.addUnit('captain', PLAYER, x - 3, y + 2);
  const foe = g.addUnit('knight', ENEMY, x + 4, y + 2);
  for (const e of [queen, guard, foe]) e.peaceful = true;
  const { hp } = guard;
  g.issue(PLAYER, { t: 'cast', ids: [nettle.id], x: x + 3, y: y + 1 });
  assert.ok(runUntil(g, () => foe.hp <= foe.maxHp - 20 && nettle.recharge > 0, 6));
  assert.equal(guard.hp, hp);
});

test('three armies are three different sides, and a foe can be picked', () => {
  const usual = { opponents: 2, map: 'mainland', mapSize: 'medium', stock: 'low', difficulty: 'normal' };
  const sides = (o) => skirmish({ ...usual, ...o }).players.map((p) => p.faction).join(' ');
  for (const faction of Object.keys(FACTIONS)) {
    assert.equal(new Set(sides({ faction }).split(' ')).size, 3);
    for (const foe of Object.keys(FACTIONS)) assert.equal(sides({ faction, foe, opponents: 1 }), `${faction} ${foe}`);
  }
  assert.equal(sides({ faction: 'elf', foe: 'elf' }), 'elf elf human', 'also one of the same kind');
});

test('a battle with elves plays the same twice, also from a save', () => {
  const g = new Game({ seed: 5, players: ['elf', 'orc'].map((faction) => ({ faction, controller: 'ai', difficulty: 'hard' })) });
  run(g, 400);
  const again = copy(g);
  run(g, 60);
  run(again, 60);
  assert.equal(checksum(again), checksum(g));
  assert.ok(g.units.some((u) => u.owner === 0 && u.def.name === 'Briar Guard'));
});

test('the computer hushes a troop on its way to a town, before anybody has noticed it', () => {
  const { g, x, y } = field(['elf', 'orc']);
  g.players[PLAYER].controller = 'ai';
  g.players[PLAYER].upgrades.lore = 1;
  g.addBuilding('farm', ENEMY, x + 6, y);
  const troop = [0, 1, 2, 3, 4].map((i) => g.addUnit('footman', PLAYER, x - 5 + (i % 2), y - 2 + i));
  const u = g.addUnit('caster', PLAYER, x - 6, y);
  u.mana = 120;
  g.commandMove([...troop, u], x + 5, y, true);
  assert.ok(runUntil(g, () => troop.filter((t) => t.isHushed).length >= 4, 3));
  assert.ok(runUntil(g, () => !troop.some((t) => t.isHushed), 30));
});
