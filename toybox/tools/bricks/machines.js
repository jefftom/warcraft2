// Everything on land and in the air that is built of bricks. The ships are in fleet.js.
import { LAND } from './machines-land.js';

export const MACHINES = Object.fromEntries(['human', 'orc', 'elf'].map((f) => [f, { ...LAND[f] }]));
