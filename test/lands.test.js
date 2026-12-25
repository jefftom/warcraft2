// The kinds of random map: fair, whole, and good to play on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SEASONS, T } from '../src/config.js';
import { EditorDoc } from '../src/editor-doc.js';
import { Game } from '../src/game.js';
import { LANDS } from '../src/lands.js';
import { sizesOf } from '../src/protocol.js';
import { loadGame, saveGame } from '../src/save.js';
import { checkScenario } from '../src/scenario.js';

const make = (map, seed, size = 80, n = 2, more = {}) => new Game({ seed, map, mapSize: size, players: Array.from({ length: n }, () => ({ controller: 'idle' })), ...more });
const count = (g, type) => g.buildings.filter((b) => b.type === type).length;

// Whether somebody on foot can stand next to it, coming from the first town.
function walkable(g) {
  const from = g.footing(g.starts[0].x + 4, g.starts[0].y + 4);
  const seen = g.onFoot(from.x, from.y);
  return (b) => {
    for (let y = b.y - 1; y <= b.y + b.size; y++) for (let x = b.x - 1; x <= b.x + b.size; x++) if (g.map.inBounds(x, y) && seen[y * g.map.w + x]) return true;
    return false;
  };
}

for (const land of Object.keys(LANDS).filter((k) => k !== 'islands')) {
  test(`${LANDS[land].label}: the same for everyone, and everything can be reached`, () => {
    for (const size of sizesOf(land)) {
      for (const n of [2, 3, 4]) {
        for (let seed = 1; seed <= 6; seed++) {
          const g = make(land, seed, size, n);
          const about = `${land} ${size}, ${n} players, seed ${seed}`;
          const { tiles, w, h } = g.map;
          for (let i = 0; i < tiles.length / 2; i++) assert.equal(tiles[i], tiles[tiles.length - 1 - i], `${about}: lopsided`);
          if (n > 2) for (let i = 0; i < tiles.length; i++) assert.equal(tiles[i], tiles[Math.floor(i / w) * w + w - 1 - (i % w)], `${about}: lopsided across`);
          assert.equal(tiles.length, w * h);
          const near = walkable(g);
          const far = g.buildings.filter((b) => (b.type === 'goldmine' || b.type === 'townhall') && !near(b));
          assert.equal(far.length, land === 'lake' ? 1 : 0, `${about}: out of reach`);
          assert.equal(g.units.length, 3 * n, about);
          for (const b of g.buildings) {
            const wet = g.map.get(b.x, b.y) === T.WATER;
            assert.equal(wet, b.type === 'oilpatch', `${about}: ${b.type}`);
          }
        }
      }
    }
  });
}

test('each land has what gives it its name', () => {
  const share = (g, t) => g.map.tiles.filter((x) => x === t).length / g.map.tiles.length;
  const usual = make('mainland', 4);
  assert.ok(share(make('forest', 4), T.TREE) > 0.55);
  assert.ok(share(make('river', 4), T.WATER) > 0.06);
  assert.ok(share(make('mountains', 4), T.ROCK) > share(usual, T.ROCK) * 2);
  const lake = make('lake', 4);
  assert.ok(share(lake, T.WATER) > 0.15);
  assert.equal(count(lake, 'oilpatch'), 4);
  assert.equal(count(usual, 'oilpatch'), 0);
  // A kind that nobody has heard of is the usual one.
  assert.deepEqual(make('constructor', 4).map.tiles, usual.map.tiles);
});

test('the season is only a matter of looks, and stays with the map', () => {
  const summer = make('river', 5);
  for (const season of Object.keys(SEASONS)) {
    const g = make('river', 5, 80, 2, { season });
    assert.equal(g.map.season, season);
    assert.deepEqual(g.map.tiles, summer.map.tiles);
    assert.equal(loadGame(JSON.parse(JSON.stringify(saveGame(g)))).map.season, season);
  }
  assert.equal(make('river', 5, 80, 2, { season: 'toString' }).map.season, 'summer');

  const doc = new EditorDoc({ ...EditorDoc.random(64, 2, 'forest', 3), season: 'wastes' });
  const { scenario } = checkScenario(JSON.parse(JSON.stringify(doc.toScenario())));
  assert.equal(scenario.season, 'wastes');
  assert.equal(new Game({ scenario, seed: 1 }).map.season, 'wastes');
  const { season, ...old } = scenario; // maps from before there were seasons
  assert.equal(checkScenario(old).scenario.season, 'summer');
  assert.equal(checkScenario({ ...old, season: '__proto__' }).scenario.season, 'summer');
});
