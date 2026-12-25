// The seasons in bricks (`game.map.season`): which colours the plates of the
// ground and the sea have, and what floats on the water. Trees and rocks are
// built in woods.js, the light is in ../seasons.js, and the bedroom has its own
// table in bedroom-seasons.js.

import * as THREE from 'three';
import { hash } from '../../../src/three/geo.js';
import { BRICK_COLORS as C } from './kit.js';

/** Which of a list of [share, colour] a number from 0 to 1 picks, or the last one. */
const pick = (list, r) => list.find(([share]) => (r -= share) < 0)?.[1] ?? list[list.length - 1][1];

/** Smooth noise from 0 to 1, for patches about `size` tiles across. */
function drift(x, y, size, seed) {
  const u = x / size;
  const v = y / size;
  const i = Math.floor(u);
  const j = Math.floor(v);
  const ease = (t) => t * t * (3 - 2 * t);
  const at = (a, b) => hash(a * 7919 + b * 104729 + seed);
  const fu = ease(u - i);
  const top = at(i, j) + (at(i + 1, j) - at(i, j)) * fu;
  return top + (at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * fu - top) * ease(v - j);
}

/**
 * `land` picks the colour of open ground in plates of 2 x 2 tiles; `dirt`, `rock`
 * and `wood` are the plates under those. `studs(x, y, kind)` may name another colour
 * for a single stud at (x, y), in tiles. `shore` is [plate, now and then, bed], the
 * `cut` shows where land meets water, from the top down, `depths` the sea from the
 * coast outwards (the first is not used). `floats` are plates that lie on the water:
 * the chance for a tile at each distance from land, and their size in studs. `lawn`
 * takes the place of the light and dark green plates that some buildings stand on.
 * `chips` fly from a rock blown to bits; `dust` and `puff` are the dust of that and of
 * heavy hits on the ground.
 */
export const BRICK_LOOKS = {
  summer: {
    land: [[0.07, '#469c47'], [0.88, C.green], [0.05, '#367a38']],
    dirt: C.tan,
    rock: C.lightGrey,
    wood: C.darkGreen,
    shore: [C.sand, C.tan, [214, 196, 146]],
    cut: [C.sand, C.tan, C.darkTan],
    mud: [18, 66, 112],
    depths: ['#8fdcea', '#8fdcea', '#4fb4dd', '#2f95d2', '#2483c6', '#1f76b9', '#1b6cae', '#1a65a6'],
    surf: ['#f4fbfc', '#cfeef5'],
    chips: [C.lightGrey, C.darkGrey, C.tan],
    dust: '#cdbb95',
    puff: '#cbbf9f',
  },
  winter: {
    land: [[0.16, '#b4c1cf'], [0.7, '#c4cdd6'], [0.14, '#a9b9ca']],
    dirt: '#947f69',
    rock: '#8b96a4',
    wood: '#8fa3b8',
    // Green comes through the snow, and snow lies on the paths.
    studs(x, y, kind) {
      const n = drift(x, y, 3.4, 5) + (hash(Math.round(x * 5) * 31 + Math.round(y * 5) * 577) - 0.5) * 0.2;
      if (kind === 'dirt') return n > 0.66 ? '#b9c2cb' : n < 0.24 ? '#7d6a56' : null;
      if (kind === 'wood') return n > 0.6 ? '#4b7a58' : null;
      return n > 0.83 ? (n > 0.9 ? '#477f4b' : '#648f66') : null;
    },
    shore: ['#9fc6d8', '#c4d3de', [140, 172, 188]],
    cut: ['#c4d3de', '#9fc6d8', '#7ba4bb'],
    mud: [14, 44, 74],
    depths: ['#7fbad0', '#7fbad0', '#3f86a8', '#27668c', '#1d5377', '#184669', '#143d5e', '#123756'],
    surf: ['#cfdde6', '#a9d0e0'],
    floats: { colors: ['#c9d8e2', '#a9cfdf', '#b9d6e3'], chance: [0, 0.85, 0.5, 0.2, 0.05], size: [2, 4] },
    lawn: ['#bec9d3', '#a3b4c5'],
    chips: ['#dde4ea', '#9fa8b3', C.darkGrey],
    dust: '#e3e9ef',
    puff: '#d9e1e8',
  },
  wastes: {
    land: [[0.12, '#8d5638'], [0.72, '#7f4b33'], [0.1, '#6f4030'], [0.06, '#93735a']],
    dirt: '#a08a70',
    rock: '#4c4a50',
    wood: '#4a332b',
    // Ash in drifts, and dark red where it is hottest.
    studs(x, y, kind) {
      const n = drift(x, y, 3.8, 9) + (hash(Math.round(x * 5) * 31 + Math.round(y * 5) * 577) - 0.5) * 0.22;
      if (kind === 'dirt') return n > 0.7 ? '#8a745c' : n < 0.2 ? '#b19c80' : null;
      if (kind === 'wood') return n > 0.62 ? '#6a4c38' : null;
      return n > 0.76 ? C.darkTan : n < 0.2 ? '#642f25' : null;
    },
    shore: ['#8f7440', '#6d5230', [96, 92, 40]],
    cut: ['#8f7440', '#6d5230', '#4a3626'],
    mud: [28, 44, 22],
    depths: ['#8a9c3e', '#8a9c3e', '#62782e', '#4b6329', '#3d5426', '#334822', '#2c401f', '#28391d'],
    surf: ['#aaa858', '#8f9440'],
    floats: { colors: ['#7f8a30', '#69782a', '#97953c'], chance: [0, 0.22, 0.2, 0.14, 0.1, 0.07, 0.05, 0.05], size: [1, 3] },
    lawn: ['#7f4b33', '#5d382b'],
    chips: ['#4c4a50', C.black, '#7f4b33'],
    dust: '#8d6a54',
    puff: '#a5826a',
  },
};

/** Vertex shader code that lays `lawn` under the buildings, or nothing in summer. */
export function lawnSwap({ lawn }) {
  if (!lawn) return '';
  const glsl = (c) => `vec3( ${new THREE.Color(c).toArray().map((v) => v.toFixed(4)).join(', ')} )`;
  return [C.green, C.darkGreen].map((from, i) => `if ( transformed.y < 0.14 && distance( vColor.rgb, ${glsl(from)} ) < 0.01 ) vColor.rgb = ${glsl(lawn[i])};`).join('\n');
}

/** The colour of open ground at a tile. */
export const landColor = (look, x, y) => pick(look.land, hash(Math.floor(x / 2) * 7919 + Math.floor(y / 2) * 104729));
