// What a tower turns into when it gets a gun: the Cannon Tower and the Boom
// Tower. A gun tower is a tower with `tier` 2; buildings.js draws it under the
// name 'guntower'. The gun itself is the one of the cannon on special maps.

import { box, cyl, ico, prism } from './geo.js';
import { SWATCH as C } from './palette.js';
import { GLOW, PT, TAU, doorAt, flagAt, plinth, shieldShape, torchAt } from './building-kit.js';
import { BONE, CUT, LOG, LOG_DARK, LOG_PALE, ROPE, brazier, earth, horn, bend, log, place, roundWall, skull } from './orc-buildings.js';

/** A gun on a turntable that stands at height `y`: the barrel is pitched up from the trunnions of a squat oak carriage. */
export function mountGun(p, y) {
  const pitch = 0.42;
  const tilt = Math.PI / 2 - pitch;
  const along = (d) => ({ y: 0.3 + Math.sin(pitch) * d, z: -0.06 + Math.cos(pitch) * d, rx: tilt });
  p.gun.push(cyl(0.44, 0.48, 0.07, 12, C.woodDark, { y: 0.035 }));
  p.gun.push(cyl(0.4, 0.4, 0.02, 12, C.wood, { y: 0.075 }));
  for (const s of [-1, 1]) {
    p.gun.push(prism([[-0.36, 0.06], [0.3, 0.06], [0.24, 0.3], [0.02, 0.4], [-0.14, 0.38], [-0.36, 0.18]], 0.09, C.wood, { x: s * 0.24, ry: -Math.PI / 2 }));
    p.gun.push(cyl(0.07, 0.07, 0.05, 8, C.ironDark, { x: s * 0.3, y: 0.31, z: 0, rz: Math.PI / 2 }));
  }
  const iron = '#4b5057';
  p.gunMetal.push(cyl(0.17, 0.21, 0.62, 12, iron, along(0.2)));
  p.gunMetal.push(cyl(0.21, 0.13, 0.12, 12, iron, along(-0.16)), ico(0.07, 0, iron, along(-0.26)));
  for (const d of [-0.04, 0.2]) p.gunMetal.push(cyl(0.222, 0.225, 0.06, 12, C.iron, along(d)));
  p.gunMetal.push(cyl(0.235, 0.21, 0.13, 12, iron, along(0.54)), cyl(0.24, 0.24, 0.035, 12, C.iron, along(0.61)));
  p.gun.push(cyl(0.15, 0.15, 0.02, 12, '#120f0d', along(0.622)));
  p.gun.push(cyl(0.212, 0.216, 0.075, 12, p.tc.main, along(0.33)));
  p.gunAt = [0, y, 0];
  p.muzzle = [y + 0.3 + Math.sin(pitch) * 0.66, Math.cos(pitch) * 0.66 - 0.06];
}

/** The guard tower without its roof: shorter, much stouter, bound in iron, with a gun deck on top. */
function buildCannonTower(p) {
  const { tc } = p;
  plinth(p, 1.84, 1.84);
  const n = 12;
  const deck = 1.5;
  const [r0, r1] = [0.82, 0.7];
  const rAt = (y) => r0 + ((r1 - r0) * (y - PT)) / (deck - PT);
  const turn = { ry: TAU / 24 };
  p.body.push(cyl(0.9, 0.92, 0.14, n, C.stoneDark, { y: PT + 0.06, ...turn }), cyl(r1, r0, deck - PT, n, C.stone, { y: (PT + deck) / 2, ...turn }));
  for (let y = PT + 0.12, row = 0; y < deck - 0.14; y += 0.145, row++) {
    for (let k = 0; k < n; k++) {
      if (p.rnd() > 0.55) continue;
      const a = ((k + (row % 2) * 0.5) / n) * TAU;
      p.body.push(box(0.2 + p.rnd() * 0.1, 0.115, 0.035, C.stone, { x: Math.sin(a) * rAt(y), y: y + 0.06, z: Math.cos(a) * rAt(y), ry: a, shade: (p.rnd() - 0.5) * 0.24 }));
    }
  }
  for (const y of [0.52, 1.12]) p.metal.push(cyl(rAt(y) + 0.035, rAt(y) + 0.045, 0.07, n, C.ironDark, { y, ...turn }));
  // Corbels carry a deck that is wider than the tower.
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    p.body.push(box(0.12, 0.2, 0.18, C.stoneDark, { x: Math.sin(a) * 0.75, y: deck - 0.1, z: Math.cos(a) * 0.75, ry: a }));
  }
  p.body.push(cyl(0.9, 0.82, 0.1, n, C.stoneLight, { y: deck + 0.04, ...turn }), cyl(0.7, 0.7, 0.02, n, C.wood, { y: deck + 0.095, ...turn }));
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * TAU;
    const at = (r, y) => ({ x: Math.sin(a) * r, y, z: Math.cos(a) * r, ry: a });
    p.body.push(box(0.34, 0.2, 0.16, C.stone, { ...at(0.8, deck + 0.18), shade: (p.rnd() - 0.5) * 0.12 }), box(0.38, 0.05, 0.2, tc.main, at(0.8, deck + 0.3)));
  }
  for (const a of [-0.85, 0.85]) {
    const r = rAt(0.85) + 0.005;
    p.body.push(box(0.14, 0.26, 0.04, C.stoneDark, { x: Math.sin(a) * r, y: 0.85, z: Math.cos(a) * r, ry: a }));
    p.glow.push(box(0.06, 0.17, 0.04, GLOW.win, { x: Math.sin(a) * (r + 0.012), y: 0.85, z: Math.cos(a) * (r + 0.012), ry: a }));
  }
  doorAt(p, 'S', 0, rAt(0.3) - 0.01, 0.34, 0.5);
  torchAt(p, 'S', 0.36, 0.66, rAt(0.66) - 0.05);
  p.body.push(prism(shieldShape(0.34, 0.38), 0.05, C.gold, { y: 0.98, z: rAt(0.98) + 0.02 }), prism(shieldShape(0.27, 0.31), 0.05, tc.main, { y: 0.985, z: rAt(0.98) + 0.035 }));
  p.body.push(cyl(0.02, 0.026, 0.95, 5, C.woodDark, { x: -0.62, y: deck + 0.5, z: -0.62 }), ico(0.035, 0, C.gold, { x: -0.62, y: deck + 0.99, z: -0.62 }));
  flagAt(p, -0.61, deck + 0.95, -0.62, 0.42, 0.22, tc.main, { stripe: tc.light });
  // Shot and powder at the foot, out of the rain more or less.
  for (const [x, y, z] of [[-0.8, 0.06, 0.62], [-0.66, 0.06, 0.76], [-0.82, 0.06, 0.78], [-0.76, 0.16, 0.72]]) p.metal.push(ico(0.075, 1, C.ironDark, { x, y: PT + y, z }));
  p.body.push(cyl(0.1, 0.1, 0.24, 8, C.wood, { x: 0.76, y: PT + 0.12, z: 0.72 }), cyl(0.104, 0.104, 0.03, 8, C.ironDark, { x: 0.76, y: PT + 0.17, z: 0.72 }));
  mountGun(p, deck + 0.105);
  p.fx.fires.push([-0.35, deck + 0.15, 0.5], [0.4, deck + 0.1, 0.4], [0.2, 1.0, 0.75]);
  p.core = { x0: -0.78, x1: 0.78, z0: -0.78, z1: 0.78, top: deck, round: 0.76 };
}

/** The orcs saw the spike tower off halfway up, drive in more stakes and heave a gun on top. */
function buildBoomTower(p) {
  const { tc } = p;
  earth(p, 2);
  const deck = 1.42;
  roundWall(p, 0, 0, 0.6, PT - 0.05, deck, 13);
  for (const y of [0.5, 1.18]) p.body.push(cyl(0.72, 0.74, 0.09, 13, ROPE, { y }));
  p.metal.push(cyl(0.73, 0.75, 0.08, 13, C.ironDark, { y: 0.84 }));
  // Buttresses of whole trunks.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) log(p.body, [sx * 0.82, PT - 0.1, sz * 0.82], [sx * 0.5, deck - 0.02, sz * 0.5], 0.1, 0.08, LOG_PALE);
  }
  p.body.push(cyl(0.84, 0.72, 0.14, 12, LOG, { y: deck + 0.02, ry: 0.3 }), cyl(0.8, 0.8, 0.03, 12, LOG_PALE, { y: deck + 0.1, ry: 0.3 }));
  // Stakes all round, low enough to shoot over.
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * TAU;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    log(p.body, [s * 0.66, deck - 0.16, c * 0.66], [s * 0.98, deck + 0.2 + (i % 2) * 0.06, c * 0.98], 0.06, 0.048, i % 2 ? LOG : LOG_DARK, { point: 0.24, tip: BONE });
  }
  // Tusks to either side of the way in, and hides in the clan's colour.
  for (const s of [-1, 1]) horn(p.body, bend([s * 0.42, PT, 0.72], [s * 0.86, 0.62, 0.98], [s * 0.5, 1.22, 0.92], 6), 0.085, 0.015, { segs: 6 });
  for (const a of [-1.15, 1.15]) p.body.push(place([box(0.4, 0.62, 0.03, tc.main, { y: 0 }), box(0.41, 0.07, 0.036, tc.light, { y: -0.2 }), box(0.46, 0.05, 0.06, LOG_DARK, { y: 0.32 })], { x: Math.sin(a) * 0.74, y: 0.86, z: Math.cos(a) * 0.74, ry: a }));
  p.body.push(box(0.36, 0.56, 0.06, '#1a110a', { y: PT + 0.28, z: 0.67 }), box(0.46, 0.07, 0.1, LOG_PALE, { y: PT + 0.6, z: 0.68 }));
  p.glow.push(box(0.16, 0.24, 0.03, GLOW.win, { x: 0.04, y: PT + 0.16, z: 0.7 }));
  skull(p, 0, 1.12, 0.78, 0.26, { rx: -0.15 });
  for (const [x, z, dx, dz] of [[-0.8, 0.3, -0.16, 0.05], [0.8, 0.3, 0.16, 0.05], [-0.8, -0.3, -0.16, 0], [0.8, -0.3, 0.16, 0]]) {
    log(p.body, [x - dx * 0.4, PT - 0.08, z - dz * 0.4], [x + dx, PT + 0.34, z + dz], 0.045, 0.036, LOG, { point: 0.14, tip: CUT });
  }
  log(p.body, [-0.64, deck, -0.64], [-0.66, deck + 1.0, -0.66], 0.03, 0.02, LOG_DARK, { segs: 5 });
  flagAt(p, -0.65, deck + 0.98, -0.66, 0.42, 0.22, tc.main, { stripe: tc.light });
  brazier(p, 0.62, 0.84, 0.16, 0.7);
  mountGun(p, deck + 0.115);
  p.fx.fires.push([-0.35, deck + 0.15, 0.5], [0.4, deck + 0.1, 0.4], [-0.3, 0.9, 0.7]);
  p.core = { x0: -0.66, x1: 0.66, z0: -0.66, z1: 0.66, top: deck, round: 0.62 };
}

export const GUN_BUILDERS = { guntower: buildCannonTower };
export const GUN_ORC_BUILDERS = { guntower: buildBoomTower };
export const GUN_HEIGHT = { guntower: 2.3 };
