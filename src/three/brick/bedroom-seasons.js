// The seasons on the bedroom floor (`game.map.season`): the colours of the play
// mat and the crayons used on it, and of the plates the sea is made of. The
// woods and rocks of each season are in bedroom-foliage.js.

import { BRICK_LOOKS } from './seasons.js';

/** The sea, as in the brick style but for the foam under the shallows. */
const sea = (season, bed) => ({ ...BRICK_LOOKS[season], shore: [...BRICK_LOOKS[season].shore.slice(0, 2), bed] });

/**
 * `foam` are the four colours of mat, `ink` the crayon on dirt and on rock, the
 * felt under the woods (dark and light) and the foam rim along the coast, `pool`
 * the foam the sea is laid on, `wax` the crayons of the drawings, `window` the light
 * of the sun through the window: where it doesn't fall, and where it does. `flakes` is
 * how dark the shadows of paper snowflakes in that window are, `sky` what is outside it.
 */
export const ROOM_LOOKS = {
  summer: {
    ...sea('summer', [222, 208, 176]),
    foam: ['#9bb489', '#82aea5', '#d0bf97', '#93adbb'],
    ink: { dirt: '#a9794a', rock: '#7d828a', felt: ['#33523f', '#41644b'], rim: '#dccfae' },
    window: [[0.8, 0.82, 0.9], [1.24, 1.13, 0.93]],
    sky: '#fff3d2',
    pool: '#33688a',
    wax: ['#f7efd9', '#5f7a86', '#a8674f', '#f7efd9', '#6b7d5c', '#8a6f8f', '#f7efd9', '#b06a62'],
  },
  winter: {
    ...sea('winter', [196, 212, 220]),
    foam: ['#c3ced4', '#9fbccd', '#d0cfc8', '#b3c6d1'],
    ink: { dirt: '#8d7a68', rock: '#75808c', felt: ['#6b87a0', '#86a0b5'], rim: '#dbe1e4' },
    window: [[0.76, 0.83, 0.96], [1.13, 1.12, 1.07]],
    flakes: 0.75,
    sky: '#d3e4f2',
    pool: '#2f5c79',
    wax: ['#5d8fb4', '#4f7a9a', '#f4f6f7', '#5d8fb4', '#6f8aa0', '#7a6f9a', '#f4f6f7', '#b0655f'],
  },
  wastes: {
    ...sea('wastes', [150, 134, 74]),
    foam: ['#a56c4e', '#855848', '#a3875f', '#725149'],
    ink: { dirt: '#54443c', rock: '#45424a', felt: ['#3e2c2c', '#573c36'], rim: '#a08a55' },
    window: [[0.84, 0.79, 0.81], [1.22, 1.07, 0.84]],
    sky: '#ffd49a',
    pool: '#4c5a2a',
    wax: ['#e8c98a', '#4a3531', '#d98a4a', '#e8c98a', '#59683a', '#e0b070', '#e8c98a', '#6e2f28'],
  },
};
