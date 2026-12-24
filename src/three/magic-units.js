// The spellcasters and what comes of their spells: the Lamplighter with a
// lantern on a pole, the Bog Witch with a kettle on hers, the Bone Brawler that
// climbs out of the ground, and the rubber duck that anybody can be turned into.

import { box, cyl, cone, sphere, ico, polys, prism, torus, mix } from './geo.js';
import { SWATCH } from './palette.js';
import {
  approach,
  clamp01,
  COL,
  HALF_PI,
  HAND_R,
  humanBones,
  humanFace,
  humanHit,
  humanLegs,
  humanMotion,
  inCombat,
  lerp,
  makeRig,
  orcBones,
  orcFace,
  readiness,
  rod,
  smooth,
  strikeCurve,
  strut,
  TAU,
} from './unit-kit.js';

const ROBE = '#eee4cc';
const ROBE_DARK = '#c9b893';
const FLAME = '#ffb52e';
const FLAME_CORE = '#fff2b8';
const MOSS = '#93a04c';
const MOSS_DARK = '#6d7a36';
const PEAT = '#54472f';
const FELT = '#55424c';
const BREW = '#86f23c';
const BREW_CORE = '#e2ff9c';
const BONE = '#f1e8cf';
const BONE_DARK = '#cbbd98';
const HOLLOW = '#2e261d';
const DUCK = '#ffd31c';
const DUCK_DARK = '#eab20e';
const BILL = '#ff8416';

/**
 * Cloth hanging in folds: rows of { y, r, rz, x, z } from top to bottom, `n`
 * folds round. `rag` tears the lowest edge, colorOf(row, fold) paints it.
 */
export function folds(rows, n, colorOf, rag = 0, both = false) {
  const at = (i, j) => {
    const { y, r, rz = r, x = 0, z = 0 } = rows[i];
    const a = ((j - 0.5) / n) * TAU;
    // Every other fold lies a little deeper, and hangs a little lower.
    const deep = i && j % 2 ? 0.94 : 1;
    const torn = i === rows.length - 1 ? rag * (j % 2 ? 1 : ((j * 5) % 7) / 14) : 0;
    return [x + Math.sin(a) * r * deep, y - torn, z + Math.cos(a) * rz * deep];
  };
  const list = [];
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < n; j++) list.push([colorOf(i, j), at(i + 1, j), at(i + 1, (j + 1) % n), at(i, (j + 1) % n), at(i, j)]);
  return polys(list, both);
}

// ---- the Lamplighter ------------------------------------------------------------------

const POLE_TOP = 0.86; // above the hand

function buildLamplighter(k, tc) {
  humanLegs(k, COL.trousers, COL.boot);
  k.on('root').m(cyl(0.125, 0.14, 0.1, 8, ROBE, { y: 0.33 }));
  // The robe opens over the boots; a stole in the team's colour runs down it.
  const pale = (i, j) => (j % 2 ? mix(ROBE, ROBE_DARK, 0.55) : ROBE);
  k.on('hem').m(folds([{ y: 0.385, r: 0.142 }, { y: 0.2, r: 0.185 }, { y: 0.045, r: 0.228 }], 10, pale), folds([{ y: 0.075, r: 0.226 }, { y: 0.04, r: 0.236 }], 10, () => tc.main));
  for (const s of [1, -1]) k.m(box(0.115, 0.34, 0.02, tc.main, { y: 0.225, z: 0.192 * s, rx: -0.25 * s }), box(0.12, 0.045, 0.024, SWATCH.gold, { y: 0.1, z: 0.224 * s, rx: -0.25 * s }));
  k.on('torso');
  k.m(cyl(0.125, 0.14, 0.22, 9, ROBE, { y: 0.475 }), cyl(0.146, 0.148, 0.045, 9, SWATCH.leather, { y: 0.385 }));
  k.x(box(0.05, 0.045, 0.02, SWATCH.gold, { y: 0.385, z: 0.142 }));
  // A short mantle over the shoulders with a pale scalloped edge.
  k.m(folds([{ y: 0.63, r: 0.085 }, { y: 0.56, r: 0.2, rz: 0.165 }, { y: 0.455, r: 0.262, rz: 0.208 }], 12, (i, j) => (j % 2 ? mix(tc.main, tc.dark, 0.3) : tc.main), 0.03, true));
  k.m(folds([{ y: 0.468, r: 0.26, rz: 0.206 }, { y: 0.442, r: 0.267, rz: 0.213 }], 12, () => tc.light, 0.03, true));
  k.x(ico(0.032, 0, SWATCH.gold, { y: 0.55, z: 0.182 }));
  // Satchel on one hip and an oil can on the other.
  k.on('root');
  k.m(box(0.075, 0.14, 0.17, SWATCH.leather, { x: 0.205, y: 0.31, z: 0.03, rz: 0.12 }), box(0.082, 0.07, 0.176, COL.leatherDark, { x: 0.21, y: 0.35, z: 0.03, rz: 0.12 }));
  k.x(box(0.02, 0.03, 0.03, SWATCH.gold, { x: 0.252, y: 0.315, z: 0.03 }), cyl(0.04, 0.05, 0.085, 7, SWATCH.goldDark, { x: -0.115, y: 0.33, z: -0.16 }), cone(0.022, 0.09, 5, SWATCH.gold, { x: -0.13, y: 0.4, z: -0.18, rx: -0.5 }));
  k.on('head');
  humanFace(k, 0.695, 0.028, { r: 0.108 });
  // Grey whiskers under a deep hood that ends in a drooping point.
  k.m(box(0.15, 0.05, 0.05, '#d9d5cb', { y: 0.65, z: 0.105, rx: 0.15 }), prism([[-0.07, 0.03], [0.07, 0.03], [0.045, -0.07], [0, -0.1], [-0.045, -0.07]], 0.05, '#e8e4da', { y: 0.625, z: 0.1, rx: 0.12 }));
  k.m(sphere(0.138, 9, 7, ROBE, { y: 0.722, z: -0.032 }), cyl(0.112, 0.118, 0.036, 9, tc.main, { y: 0.7, z: 0.07, rx: HALF_PI }));
  k.on('tip').m(cone(0.088, 0.17, 7, ROBE, { y: 0.83, z: -0.1, rx: -0.85 }), cone(0.045, 0.15, 6, mix(ROBE, ROBE_DARK, 0.4), { y: 0.86, z: -0.215, rx: -2.1 }), ico(0.026, 0, SWATCH.gold, { y: 0.815, z: -0.285 }));
  for (const s of [1, -1]) {
    k.on(s > 0 ? 'armL' : 'armR');
    k.m(cyl(0.056, 0.062, 0.12, 7, ROBE, { x: 0.188 * s, y: 0.475 }), cyl(0.058, 0.084, 0.12, 7, mix(ROBE, ROBE_DARK, 0.25), { x: 0.195 * s, y: 0.375 }), cyl(0.088, 0.088, 0.024, 7, tc.main, { x: 0.197 * s, y: 0.318 }));
    k.m(ico(0.046, 0, SWATCH.skin, { x: 0.2 * s, y: 0.292 }));
  }
  const at = { x: HAND_R[0], y: HAND_R[1], z: HAND_R[2] };
  k.on('pole').local(at, () => {
    const t = POLE_TOP;
    k.m(rod([0, -0.3, 0], [0, t - 0.1, 0], 0.021, 0.019, 6, SWATCH.wood), cyl(0.028, 0.028, 0.1, 6, SWATCH.leather, {}), cyl(0.031, 0.031, 0.05, 6, tc.main, { y: 0.4 }));
    // An iron crook holds the lantern out in front.
    const hook = [[0, t - 0.12, 0], [0, t, 0.03], [0, t + 0.045, 0.1], [0, t + 0.02, 0.17], [0, t - 0.03, 0.19]];
    for (let i = 0; i + 1 < hook.length; i++) k.x(rod(hook[i], hook[i + 1], 0.016, 0.014, 5, SWATCH.ironDark));
    k.x(cyl(0.03, 0.03, 0.06, 6, SWATCH.gold, { y: t - 0.13 }));
  });
  k.on('lamp').local({ ...at, y: at.y + POLE_TOP - 0.05, z: at.z + 0.19 }, () => {
    k.x(torus(0.022, 0.007, 4, 7, SWATCH.ironDark, { y: 0.0 }), cone(0.088, 0.075, 6, SWATCH.goldDark, { y: -0.058 }), cyl(0.084, 0.084, 0.018, 6, SWATCH.ironDark, { y: -0.1 }), cyl(0.076, 0.088, 0.035, 6, SWATCH.goldDark, { y: -0.256 }));
    k.g(cyl(0.07, 0.066, 0.13, 6, FLAME, { y: -0.174 }), ico(0.05, 0, FLAME_CORE, { y: -0.165, z: 0.038, sy: 1.3 }), ico(0.05, 0, FLAME_CORE, { y: -0.165, z: -0.038, sy: 1.3 }));
    for (let i = 0; i < 6; i++) k.x(box(0.012, 0.14, 0.012, SWATCH.ironDark, { x: Math.sin((i / 6) * TAU) * 0.077, y: -0.174, z: Math.cos((i / 6) * TAU) * 0.077 }));
  });
}

// ---- the Bog Witch ------------------------------------------------------------------------

const WITCH_HAND = [-0.235, 0.29, 0.07];
const STAFF_TOP = 0.74;

function buildWitch(k, tc) {
  const skin = mix(COL.moss, COL.orc, 0.55);
  const dark = mix(COL.mossDark, COL.orcDark, 0.5);
  for (const s of [1, -1]) {
    k.on(s > 0 ? 'legL' : 'legR');
    k.m(cyl(0.045, 0.04, 0.16, 6, PEAT, { x: 0.075 * s, y: 0.14 }), box(0.1, 0.055, 0.17, skin, { x: 0.078 * s, y: 0.03, z: 0.05 }));
    for (const t of [-1, 1]) k.m(box(0.028, 0.026, 0.035, COL.hornDark, { x: 0.078 * s + t * 0.03, y: 0.022, z: 0.14 }));
  }
  k.on('root').m(cyl(0.14, 0.17, 0.1, 9, PEAT, { y: 0.31 }));
  // Skirts of old sacking, patched with the clan's colour.
  k.on('hem').m(folds([{ y: 0.36, r: 0.158 }, { y: 0.2, r: 0.205 }, { y: 0.11, r: 0.242 }], 12, (i, j) => (i && j % 3 === 0 ? tc.main : j % 2 ? mix(PEAT, '#000000', 0.25) : PEAT), 0.075, true));
  k.on('torso');
  k.m(cyl(0.15, 0.155, 0.16, 8, PEAT, { y: 0.41 }), sphere(0.175, 8, 6, MOSS_DARK, { y: 0.52, z: -0.055, sy: 0.86 }));
  k.m(cyl(0.163, 0.166, 0.055, 9, tc.main, { y: 0.375 }), box(0.07, 0.17, 0.02, tc.main, { x: 0.075, y: 0.29, z: 0.178, rx: -0.2, rz: 0.12 }), box(0.074, 0.03, 0.024, tc.light, { x: 0.086, y: 0.215, z: 0.194, rx: -0.2, rz: 0.12 }));
  for (const [x, c] of [[-0.1, '#7a4fb0'], [-0.03, BREW]]) k.m(ico(0.03, 0, c, { x, y: 0.325, z: 0.185, sy: 1.3 }), cyl(0.011, 0.011, 0.03, 4, COL.string, { x, y: 0.37, z: 0.183 }));
  // The shawl: two ragged tiers of moss, a few tatters in team colour.
  k.on('shawl');
  const moss = (i, j) => (j % 2 ? MOSS_DARK : MOSS);
  k.m(folds([{ y: 0.56, r: 0.17, z: -0.03 }, { y: 0.45, r: 0.248, rz: 0.235, z: -0.035 }, { y: 0.35, r: 0.285, rz: 0.27, z: -0.04 }], 13, (i, j) => (i && j % 4 === 1 ? tc.main : i ? mix(moss(i, j), '#000000', 0.15) : moss(i, j)), 0.09, true));
  k.m(folds([{ y: 0.655, r: 0.075, z: 0.02 }, { y: 0.585, r: 0.185, rz: 0.17, z: -0.02 }, { y: 0.49, r: 0.24, rz: 0.225, z: -0.03 }], 11, (i, j) => mix(moss(i, j), '#c9cf7e', 0.28), 0.06, true));
  // Cattails and reeds stuck in a bundle on the back.
  for (const [x, y, z, c] of [[0.13, 0.98, -0.3, 1], [0.21, 0.88, -0.25, 1], [0.05, 0.9, -0.34, 1], [0.27, 0.78, -0.2, 0], [-0.04, 0.8, -0.35, 0]]) {
    const foot = [0.08, 0.42, -0.2];
    k.m(rod(foot, [x, y, z], 0.01, 0.007, 4, c ? '#8a9a4c' : '#a8b85c'));
    if (c) k.m(cyl(0.021, 0.021, 0.1, 6, '#6b3f22', { x: lerp(foot[0], x, 0.9), y: lerp(foot[1], y, 0.9), z: lerp(foot[2], z, 0.9), rz: -(x - 0.08) * 1.6, rx: -0.2 }));
  }
  k.on('head');
  orcFace(k, 0.595, 0.17, skin, dark, { r: 0.1 });
  k.m(cone(0.03, 0.12, 5, dark, { y: 0.585, z: 0.31, rx: 1.95 }), ico(0.012, 0, '#4d6a2f', { x: 0.022, y: 0.592, z: 0.31 }));
  const hair = '#aab092';
  k.m(sphere(0.112, 7, 6, hair, { y: 0.612, z: 0.13 }));
  for (const [x, z, l] of [[0.105, 0.19, 0.17], [-0.105, 0.19, 0.15], [0.125, 0.11, 0.2], [-0.125, 0.11, 0.19], [0.08, 0.03, 0.2], [-0.07, 0.03, 0.18]]) k.m(rod([x, 0.63, z], [x * 1.25, 0.63 - l, z + 0.01], 0.026, 0.006, 4, x > 0 ? hair : mix(hair, '#000000', 0.18)));
  // A felt hat whose wide brim has seen too much rain.
  k.local({ y: 0.675, z: 0.135, rx: -0.12 }, () => {
    const brim = (n, r0, r1, c0, c1) => {
      const list = [];
      const p = (j, r) => {
        const a = (j / n) * TAU;
        const w = r === r1 ? 0.035 * Math.sin(a * 3 + 0.8) - 0.03 * Math.abs(Math.sin(a)) - 0.012 : 0.02;
        return [Math.sin(a) * r * (r === r1 ? 1.05 : 1), w, Math.cos(a) * r];
      };
      for (let j = 0; j < n; j++) list.push([j % 2 ? c0 : c1, p(j, r1), p(j + 1, r1), p(j + 1, r0), p(j, r0)]);
      return polys(list, true);
    };
    k.m(brim(14, 0.09, 0.262, FELT, mix(FELT, '#a98a9a', 0.18)));
    k.m(cyl(0.098, 0.13, 0.085, 9, FELT, { y: 0.055 }), cyl(0.12, 0.137, 0.05, 9, tc.main, { y: 0.045 }));
    k.x(box(0.05, 0.05, 0.02, SWATCH.goldDark, { y: 0.045, z: 0.128, rx: -0.2 }));
  });
  k.on('tip').local({ y: 0.675, z: 0.135, rx: -0.12 }, () => {
    k.m(rod([0, 0.09, 0], [0.012, 0.19, -0.025], 0.1, 0.068, 8, mix(FELT, '#a98a9a', 0.14)), rod([0.012, 0.185, -0.025], [0.055, 0.26, -0.075], 0.07, 0.036, 7, FELT), rod([0.055, 0.255, -0.075], [0.125, 0.245, -0.14], 0.038, 0.008, 6, mix(FELT, '#a98a9a', 0.14)));
  });
  for (const s of [1, -1]) {
    k.on(s > 0 ? 'armL' : 'armR');
    k.m(cyl(0.052, 0.07, 0.19, 6, PEAT, { x: 0.215 * s, y: 0.42, z: 0.025, rx: -0.2 }), cyl(0.074, 0.074, 0.022, 6, tc.main, { x: 0.222 * s, y: 0.335, z: 0.045, rx: -0.2 }));
    k.m(ico(0.044, 0, skin, { x: 0.232 * s, y: 0.295, z: 0.065 }));
  }
  // The staff: a root that grew as it liked, with her second-best kettle on it.
  const at = { x: WITCH_HAND[0], y: WITCH_HAND[1], z: WITCH_HAND[2] };
  k.on('pole').local(at, () => {
    const t = STAFF_TOP;
    const p = [[0.0, -0.29, 0], [0.018, 0.02, 0.012], [-0.022, 0.26, -0.012], [0.012, 0.48, 0.0], [-0.012, t - 0.08, 0.0], [0, t, 0.07], [0, t - 0.01, 0.16], [0, t - 0.06, 0.2]];
    const r = [0.026, 0.028, 0.027, 0.027, 0.03, 0.026, 0.02, 0.012];
    for (let i = 0; i + 1 < p.length; i++) k.m(rod(p[i], p[i + 1], r[i], r[i + 1], 5, i % 2 ? '#6d5438' : '#836848'));
    k.m(rod([-0.012, t - 0.09, 0], [-0.03, t + 0.08, -0.07], 0.022, 0.006, 5, '#836848'), rod([0.012, 0.47, 0], [0.09, 0.56, -0.02], 0.016, 0.005, 4, '#6d5438'), cyl(0.036, 0.036, 0.055, 6, tc.main, { y: 0.38, x: -0.005 }));
  });
  k.on('lamp').local({ ...at, y: at.y + STAFF_TOP - 0.06, z: at.z + 0.2 }, () => {
    k.m(strut([0, 0, 0], [0.066, -0.115, 0], 0.008, 0.008, SWATCH.ironDark), strut([0, 0, 0], [-0.066, -0.115, 0], 0.008, 0.008, SWATCH.ironDark));
    k.x(sphere(0.092, 8, 6, SWATCH.ironDark, { y: -0.175, sy: 0.88 }), cyl(0.09, 0.082, 0.025, 8, SWATCH.iron, { y: -0.118 }));
    // Its brew glows over the rim and through the cracks.
    k.g(cyl(0.076, 0.076, 0.016, 8, BREW, { y: -0.104 }), ico(0.032, 0, BREW_CORE, { x: 0.024, y: -0.098, z: 0.014, sy: 0.7 }), ico(0.024, 0, BREW_CORE, { x: -0.03, y: -0.098, z: -0.02, sy: 0.8 }));
    for (let i = 0; i < 4; i++) k.g(box(0.03, 0.062, 0.012, BREW, { x: Math.sin(i * 1.57 + 0.4) * 0.087, y: -0.172, z: Math.cos(i * 1.57 + 0.4) * 0.087, ry: i * 1.57 + 0.4, rz: 0.5 - (i % 2) }));
  });
}

/** Both casters: they lean on the pole, swing it at a mark and hold it high for a spell. */
function poseCaster(P, u, st, clock, dt) {
  const { b } = this;
  const ph = humanMotion(P, b, u, st, clock, this.stride, 0.3);
  const w = st.walk;
  const idle = 1 - w;
  const sway = Math.sin(ph * 2 - 0.8);
  P.rot(b.torso, this.stoop, 0, 0);
  // Short steps, or the knees would come through the cloth.
  P.rot(b.legL, Math.sin(ph) * 0.3 * w, 0, 0);
  P.rot(b.legR, -Math.sin(ph) * 0.3 * w, 0, 0);
  P.rot(b.hem, 0.1 * w + 0.05 * sway * w + 0.012 * Math.sin(clock * 1.4 + st.seed * 7), 0, 0.05 * Math.sin(ph) * w);
  if (b.shawl !== undefined) P.rot(b.shawl, 0.04 * sway * w, 0, 0.04 * Math.sin(ph) * w);
  P.rot(b.tip, -0.12 * w + 0.12 * sway * w + 0.04 * Math.sin(clock * 1.6 + st.seed * 5) * idle, 0, 0.06 * Math.sin(clock * 1.1 + st.seed * 9));

  // A big drop in mana means a spell; it gets a grander gesture than a shot.
  if (u.mana < (st.mana ?? u.mana) - 8) st.spell = 1;
  st.mana = u.mana;
  st.spell = Math.max(0, (st.spell || 0) - dt / 0.75);
  const spell = smooth(Math.min(1, st.spell * 2.2));
  const fight = inCombat(u) && !spell;
  st.aim = approach(st.aim, fight ? 1 : 0, dt * 6);
  const A = smooth(st.aim);
  const charge = readiness(u, 0.6) * A;
  const shot = spell ? 0 : smooth(u.attackAnim / 0.3);

  // Leaning on the pole: it stays upright and pokes the ground every other step.
  P.mixRot(b.armL, -0.3 - 0.2 * Math.sin(ph) * w, 0, 0.06, 1);
  P.mixRot(b.armR, -0.5 + 0.22 * Math.sin(ph) * w, 0, -0.14, 1);
  let tilt = 0.03 + 0.11 * Math.sin(ph) * w;
  const k = Math.max(A, shot);
  if (k > 0) {
    P.mixRot(b.armR, lerp(lerp(-1.0, -1.5, charge), -1.65, shot), 0, -0.1, k);
    P.mixRot(b.armL, lerp(-0.45, -1.3, Math.max(charge, shot)), 0, -0.15, k);
    P.rot(b.torso, lerp(-0.1 * charge, 0.2, shot) * k, 0, 0);
    tilt = lerp(tilt, lerp(lerp(0.12, -0.2, charge), 0.62, shot), k);
  }
  if (spell > 0) {
    // Both arms go up, and the light swells.
    P.mixRot(b.armR, -2.55, 0, 0.05, spell);
    P.mixRot(b.armL, -2.5, 0, 0.45, spell);
    P.rot(b.torso, -0.16 * spell, 0, 0);
    P.rot(b.head, -0.2 * spell, 0, 0);
    tilt = lerp(tilt, 0.1, spell);
  }
  P.orient(b.pole, tilt, 0, 0.04 * w);
  // The lantern hangs straight down and swings.
  P.orient(b.lamp, 0.1 * Math.sin(clock * 2.2 + st.seed * TAU) * (0.5 + w), 0, 0.12 * Math.sin(clock * 1.7 + st.seed * 11) + 0.2 * Math.sin(ph) * w, 1);
  const swell = 1 + 0.18 * charge + 0.35 * shot + 0.75 * spell;
  P.scale(b.lamp, swell);
  st.glow = 0.7 + charge * 0.5 + shot * 0.5 + spell * 1.1; // for the layer's shine()
  humanHit(P, b, u);
}

// ---- the Bone Brawler ---------------------------------------------------------------------------

const CLUB_HAND = [-0.25, 0.27, 0.03];

function buildBrawler(k, tc) {
  for (const s of [1, -1]) {
    k.on(s > 0 ? 'legL' : 'legR');
    const x = 0.09 * s;
    k.m(rod([x, 0.25, 0], [x, 0.15, 0.01], 0.034, 0.028, 6, BONE), ico(0.042, 0, BONE, { x, y: 0.145, z: 0.012 }), rod([x, 0.14, 0.01], [x, 0.05, 0], 0.028, 0.032, 6, BONE_DARK));
    // Feet two sizes too big.
    k.m(box(0.105, 0.045, 0.12, BONE_DARK, { x, y: 0.026, z: 0.015 }));
    for (const t of [-1, 0, 1]) k.m(box(0.028, 0.036, 0.085, BONE, { x: x + t * 0.036, y: 0.022, z: 0.1, ry: t * 0.12 }));
  }
  k.on('root');
  k.m(cyl(0.12, 0.095, 0.075, 8, BONE_DARK, { y: 0.275, sz: 0.72 }), cyl(0.128, 0.128, 0.036, 8, SWATCH.leather, { y: 0.315, sz: 0.76 }));
  k.on('rag').m(polys([[tc.main, [-0.09, 0.32, 0.1], [-0.075, 0.16, 0.135], [-0.02, 0.13, 0.14], [0.03, 0.17, 0.138], [0.075, 0.12, 0.135], [0.09, 0.32, 0.1]], [tc.dark, [0.09, 0.32, -0.1], [0.08, 0.13, -0.135], [0.02, 0.18, -0.14], [-0.04, 0.12, -0.14], [-0.085, 0.17, -0.135], [-0.09, 0.32, -0.1]]], true));
  k.on('torso');
  // A barrel of ribs round nothing much.
  k.m(rod([0, 0.3, -0.03], [0, 0.6, -0.02], 0.034, 0.03, 6, BONE_DARK), cyl(0.105, 0.082, 0.2, 8, HOLLOW, { y: 0.465, sz: 0.78 }));
  for (const [y, r] of [[0.395, 0.118], [0.455, 0.146], [0.515, 0.15]]) k.m(torus(r, 0.021, 4, 11, BONE, { y, rx: HALF_PI - 0.12, sy: 0.78 }));
  k.m(box(0.045, 0.17, 0.03, BONE, { y: 0.462, z: 0.118, rx: -0.12 }));
  for (const s of [1, -1]) k.m(rod([0.02 * s, 0.565, 0.07], [0.2 * s, 0.55, 0], 0.02, 0.024, 5, BONE));
  k.on('head');
  const y = 0.735;
  k.m(sphere(0.155, 10, 8, BONE, { y: y + 0.015, z: 0.005, sy: 0.92, sz: 1.02 }), box(0.17, 0.09, 0.09, BONE, { y: y - 0.095, z: 0.09 }));
  // One eye socket bigger than the other, and something still awake in there.
  for (const [x, r, g] of [[0.06, 0.05, 0.017], [-0.058, 0.041, 0.013]]) {
    k.m(sphere(r, 7, 5, HOLLOW, { x, y: y - 0.002, z: 0.124, sz: 0.6, sy: 1.08 }));
    k.g(ico(g, 0, '#ffe08a', { x: x * 0.92, y: y - 0.004, z: 0.155 }));
  }
  k.m(prism([[-0.02, -0.018], [0.02, -0.018], [0, 0.022]], 0.02, HOLLOW, { y: y - 0.058, z: 0.138 }), box(0.15, 0.028, 0.02, HOLLOW, { y: y - 0.115, z: 0.13 }));
  for (const x of [-0.055, -0.02, 0.02]) k.m(box(0.028, 0.034, 0.018, '#fffaf0', { x, y: y - 0.107, z: 0.14 }));
  // A knotted headscarf keeps it all together.
  k.m(cyl(0.157, 0.163, 0.05, 10, tc.main, { y: y + 0.062, z: 0.004, sz: 1.02, rx: 0.12 }), cyl(0.163, 0.164, 0.014, 10, tc.light, { y: y + 0.036, z: 0.004, sz: 1.02, rx: 0.12 }));
  k.on('knot').m(ico(0.038, 0, tc.main, { y: y + 0.045, z: -0.165 }), polys([[tc.main, [0.0, y + 0.06, -0.17], [0.05, y - 0.06, -0.235], [0.1, y - 0.04, -0.225], [0.03, y + 0.06, -0.17]], [tc.dark, [0.0, y + 0.05, -0.17], [-0.03, y - 0.1, -0.225], [-0.085, y - 0.08, -0.215], [-0.03, y + 0.06, -0.17]]], true));
  k.on('jaw').m(box(0.145, 0.045, 0.1, BONE_DARK, { y: y - 0.155, z: 0.082 }), box(0.028, 0.03, 0.018, '#fffaf0', { x: 0.04, y: y - 0.13, z: 0.134 }), box(0.028, 0.03, 0.018, '#fffaf0', { x: -0.038, y: y - 0.13, z: 0.134 }));
  for (const s of [1, -1]) {
    k.on(s > 0 ? 'armL' : 'armR');
    k.m(ico(0.054, 0, BONE, { x: 0.215 * s, y: 0.545 }), rod([0.22 * s, 0.53, 0], [0.235 * s, 0.42, 0.005], 0.031, 0.026, 6, BONE), ico(0.038, 0, BONE, { x: 0.237 * s, y: 0.41, z: 0.005 }), rod([0.238 * s, 0.4, 0.005], [0.248 * s, 0.3, 0.025], 0.026, 0.03, 6, BONE_DARK), box(0.075, 0.07, 0.08, BONE, { x: 0.25 * s, y: 0.268, z: 0.03 }));
  }
  // Somebody else's thigh bone.
  k.on('club').local({ x: CLUB_HAND[0], y: CLUB_HAND[1], z: CLUB_HAND[2] }, () => {
    k.m(rod([0, -0.12, 0], [0, 0.42, 0], 0.03, 0.05, 7, BONE), ico(0.05, 0, BONE_DARK, { x: 0.02, y: -0.13 }), ico(0.045, 0, BONE_DARK, { x: -0.025, y: -0.13 }));
    k.m(ico(0.1, 1, BONE, { z: 0.06, y: 0.48 }), ico(0.092, 1, BONE, { z: -0.06, y: 0.465 }), ico(0.07, 0, BONE_DARK, { y: 0.42 }), cyl(0.038, 0.036, 0.1, 6, tc.main, { y: 0.02 }));
  });
}

function poseBrawler(P, u, st, clock, dt) {
  const { b } = this;
  const ph = humanMotion(P, b, u, st, clock, 0.72, 0.6);
  const w = st.walk;
  const idle = 1 - w;
  const t = clock + st.seed * 40;
  // Loose in every joint: a rolling strut, a rattling jaw, a head that hops.
  P.rot(b.torso, 0.05, 0, 0.1 * Math.sin(ph) * w + 0.05 * Math.sin(t * 1.9) * idle);
  P.rot(b.root, 0, 0, -0.05 * Math.sin(ph) * w);
  P.rot(b.rag, 0.15 * Math.sin(ph * 2) * w, 0, 0);
  P.rot(b.knot, 0.25 * w + 0.15 * Math.sin(ph * 2) * w, 0, 0.12 * Math.sin(t * 1.4));
  P.rot(b.head, 0.05, 0, 0.09 * Math.sin(t * 1.3) * idle - 0.08 * Math.sin(ph) * w);
  const chatter = smooth((Math.sin(t * 0.9) - 0.55) / 0.3);
  P.move(b.jaw, 0, -0.012 - 0.022 * chatter * Math.abs(Math.sin(t * 17)) - 0.014 * Math.abs(Math.cos(ph)) * w, 0);
  const pop = smooth((Math.sin(t * 0.53) - 0.86) / 0.1) * idle;
  P.move(b.head, 0, 0.055 * pop, 0);
  P.rot(b.head, 0, Math.sin(t * 6) * 0.3 * pop, 0);

  // The club rests on the shoulder until there is somebody to knock down.
  const fight = inCombat(u);
  st.guard = approach(st.guard, fight ? 1 : 0, dt * 7);
  const g = smooth(st.guard);
  P.mixRot(b.armR, -1.1 + 0.08 * Math.sin(ph) * w, 0, 0.1, 1 - g);
  let tilt = -0.75;
  let roll = 0.25;
  if (g > 0) {
    let raise = readiness(u, 0.42);
    let down = 0;
    if (u.attackAnim > 0) {
      const s = 1 - u.attackAnim / 0.3;
      down = strikeCurve(s, 0.4) * (1 - smooth((s - 0.65) / 0.35));
      raise = 1 - smooth(s / 0.4);
    }
    P.mixRot(b.armR, lerp(lerp(-1.1, -2.9, raise), -0.75, down), 0, lerp(-0.1, 0.35, down), g);
    P.mixRot(b.armL, lerp(-0.5, 0.5, raise), 0, lerp(0.5, 0.2, down), g);
    tilt = lerp(tilt, lerp(lerp(0.2, -1.1, raise), 1.9, down), g);
    roll = lerp(roll, 0, g);
    P.rot(b.torso, lerp(-0.18 * raise, 0.4, down) * g, lerp(-0.25 * raise, 0.25, down) * g, 0);
    P.move(b.root, 0, 0.05 * raise * g - 0.03 * down * g, (0.1 * down - 0.02 * raise) * g);
    P.rot(b.legL, (-0.25 - 0.15 * down) * g, 0, 0.1 * g);
    P.rot(b.legR, 0.25 * g, 0, -0.1 * g);
    P.move(b.jaw, 0, -0.03 * raise * g, 0);
  }
  P.orient(b.club, tilt, 0, roll);
  // Fresh from the grave it climbs out of the ground, arms first.
  const age = u.life > 0 && u.def?.lifetime ? u.def.lifetime - u.life : 9;
  if (age < 0.7) {
    const k = 1 - smooth(age / 0.7);
    P.move(b.root, 0, -0.85 * k, 0);
    P.mixRot(b.armL, -2.9, 0, 0.2, k);
    P.mixRot(b.armR, -2.9, 0, -0.2, k);
  }
  humanHit(P, b, u);
}

// ---- the rubber duck -------------------------------------------------------------------------------

function buildDuck(k, tc) {
  k.on('body');
  k.m(sphere(0.265, 12, 8, DUCK, { y: 0.235, sy: 0.84, sz: 1.14 }), sphere(0.235, 12, 6, DUCK_DARK, { y: 0.165, sy: 0.7, sz: 1.16 }));
  k.m(cone(0.13, 0.26, 8, DUCK, { y: 0.375, z: -0.27, rx: -0.62, sz: 0.8 }), sphere(0.17, 10, 6, DUCK, { y: 0.33, z: 0.12 }));
  // The seam round the middle that every one of them has.
  k.m(torus(0.262, 0.008, 4, 16, DUCK_DARK, { y: 0.225, rx: HALF_PI, sy: 1.14 }));
  for (const s of [1, -1]) k.on(s > 0 ? 'wingL' : 'wingR').m(sphere(0.13, 8, 6, mix(DUCK, '#ffffff', 0.18), { x: 0.245 * s, y: 0.285, z: -0.03, sx: 0.42, sy: 0.72, sz: 1.2, rx: -0.2 }), cone(0.055, 0.12, 6, DUCK, { x: 0.255 * s, y: 0.315, z: -0.175, rx: -1.15, sx: 0.5 }));
  k.on('head');
  k.m(sphere(0.185, 12, 9, DUCK, { y: 0.63, z: 0.1 }), cone(0.035, 0.1, 5, DUCK, { y: 0.835, z: 0.06, rx: -0.5 }), cone(0.026, 0.09, 5, DUCK, { y: 0.825, z: 0.03, rx: -1.0 }));
  k.m(sphere(0.088, 8, 5, BILL, { y: 0.608, z: 0.3, sx: 1.1, sy: 0.42, sz: 1.1 }), sphere(0.07, 8, 5, mix(BILL, '#a03a00', 0.4), { y: 0.575, z: 0.285, sx: 1.05, sy: 0.36, sz: 1.05 }));
  for (const s of [1, -1]) k.m(sphere(0.04, 7, 6, '#fffdf4', { x: 0.092 * s, y: 0.675, z: 0.235, sz: 0.6 }), sphere(0.029, 7, 6, '#17130e', { x: 0.094 * s, y: 0.676, z: 0.254, sz: 0.6 }), ico(0.01, 0, '#ffffff', { x: 0.086 * s, y: 0.692, z: 0.272 }));
  // The scarf says whose it is.
  k.on('neck').m(cyl(0.165, 0.2, 0.08, 11, tc.main, { y: 0.475, z: 0.075, rx: 0.12 }), cyl(0.2, 0.202, 0.024, 11, tc.light, { y: 0.437, z: 0.07, rx: 0.12 }), ico(0.055, 0, tc.main, { x: 0.11, y: 0.46, z: 0.22 }));
  k.on('scarf').m(polys([[tc.main, [0.08, 0.47, 0.235], [0.13, 0.3, 0.32], [0.215, 0.31, 0.3], [0.15, 0.48, 0.2]], [tc.light, [0.13, 0.3, 0.323], [0.137, 0.275, 0.335], [0.222, 0.285, 0.313], [0.215, 0.31, 0.303]], [tc.dark, [0.13, 0.48, 0.21], [0.2, 0.33, 0.29], [0.265, 0.37, 0.24], [0.18, 0.49, 0.16]]], true));
}

function poseDuck(P, u, st, clock, dt) {
  const { b } = this;
  const w = st.walk;
  const idle = 1 - w;
  const t = clock + st.seed * 30;
  const ph = u.walkAnim * (TAU / 0.62);
  const s = Math.sin(ph);
  // A waddle: roll from side to side, a hop on each step.
  P.rot(b.root, 0, 0.16 * s * w, 0.2 * s * w);
  P.move(b.root, 0, Math.abs(Math.cos(ph)) * 0.05 * w, 0);
  P.rot(b.head, 0.08 * Math.cos(ph * 2) * w, -0.12 * s * w, -0.12 * s * w);
  // Standing still it rocks as if it were afloat.
  P.rot(b.root, 0.04 * Math.sin(t * 1.7) * idle, 0, 0.06 * Math.sin(t * 2.3) * idle);
  const look = Math.sin(t * 0.8);
  P.rot(b.head, 0, 0.55 * Math.sign(look) * smooth((Math.abs(look) - 0.45) / 0.3) * idle, 0);
  // Now and then, and all the time in a battle, it is furious about it.
  const angry = u.order && u.order.type !== 'move' ? smooth((Math.sin(t * 2.1) + 0.3) / 0.4) : smooth((Math.sin(t * 0.7) - 0.75) / 0.15);
  const flap = Math.abs(Math.sin(t * 13)) * angry;
  P.rot(b.wingL, 0, 0, 1.1 * flap);
  P.rot(b.wingR, 0, 0, -1.1 * flap);
  P.move(b.root, 0, 0.06 * Math.abs(Math.sin(t * 6.5)) * angry * idle, 0);
  P.rot(b.head, -0.18 * angry, 0, 0);
  P.rot(b.scarf, 0.25 * w + 0.12 * Math.sin(ph * 2) * w + 0.05 * Math.sin(t * 1.9), 0, 0);
  // Rubber gives: it squashes when struck, and when somebody has just become one.
  st.squash = Math.max(0, (st.squash || 0) - dt * 2.4, clamp01(u.flash / 0.12) * 0.6);
  const q = Math.sin(st.squash * 14) * st.squash * 0.28;
  P.scale(b.root, 1 + q * 0.6, 1 - q, 1 + q * 0.6);
}

// ---- rigs ----------------------------------------------------------------------------------------------

const lampAt = (hand, top) => [hand[0], hand[1] + top - 0.05, hand[2] + 0.19];

export const HUMAN_CASTERS = {
  caster: makeRig(
    'lamplighter',
    humanBones(
      [],
      [
        { name: 'pole', parent: 'armR', pivot: HAND_R, dir: [0, 1, 0] },
        { name: 'lamp', parent: 'pole', pivot: lampAt(HAND_R, POLE_TOP) },
      ],
      [
        { name: 'hem', parent: 'root', pivot: [0, 0.38, 0] },
        { name: 'tip', parent: 'head', pivot: [0, 0.8, -0.08] },
      ],
    ),
    { build: buildLamplighter, pose: poseCaster, stride: 0.8, stoop: 0.03, light: [1, 0.68, 0.22], drop: 0.17, metrics: { height: 1.02, radius: 0.3 } },
  ),
};

export const ORC_CASTERS = {
  caster: makeRig(
    'bog witch',
    orcBones({
      hip: 0.24,
      hipX: 0.075,
      waist: 0.34,
      neck: 0.56,
      neckZ: 0.07,
      shoulder: [0.2, 0.52],
      right: [
        { name: 'pole', parent: 'armR', pivot: WITCH_HAND, dir: [0, 1, 0] },
        { name: 'lamp', parent: 'pole', pivot: [WITCH_HAND[0], WITCH_HAND[1] + STAFF_TOP - 0.06, WITCH_HAND[2] + 0.2] },
      ],
      extra: [
        { name: 'hem', parent: 'root', pivot: [0, 0.35, 0] },
        { name: 'shawl', parent: 'torso', pivot: [0, 0.56, -0.03] },
        { name: 'tip', parent: 'head', pivot: [0, 0.77, 0.12] },
      ],
    }),
    { build: buildWitch, pose: poseCaster, stride: 0.66, stoop: 0.12, light: [0.42, 0.95, 0.16], drop: 0.12, scale: 1.08, metrics: { height: 1.05, radius: 0.32 } },
  ),
};

/** The same on either side, apart from the colour of the cloth. */
export const CONJURED = {
  bones: makeRig(
    'bone brawler',
    [
      { name: 'root', pivot: [0, 0.27, 0] },
      { name: 'torso', parent: 'root', pivot: [0, 0.32, 0] },
      { name: 'head', parent: 'torso', pivot: [0, 0.6, 0] },
      { name: 'jaw', parent: 'head', pivot: [0, 0.62, 0.04] },
      { name: 'knot', parent: 'head', pivot: [0, 0.78, -0.16] },
      { name: 'rag', parent: 'root', pivot: [0, 0.32, 0] },
      { name: 'legL', parent: 'root', pivot: [0.09, 0.25, 0] },
      { name: 'legR', parent: 'root', pivot: [-0.09, 0.25, 0] },
      { name: 'armL', parent: 'torso', pivot: [0.215, 0.54, 0] },
      { name: 'armR', parent: 'torso', pivot: [-0.215, 0.54, 0] },
      { name: 'club', parent: 'armR', pivot: CLUB_HAND, dir: [0, 1, 0] },
    ],
    { build: buildBrawler, pose: poseBrawler, metrics: { height: 0.92, radius: 0.32 } },
  ),
  duck: makeRig(
    'rubber duck',
    [
      { name: 'root', pivot: [0, 0, 0] },
      { name: 'body', parent: 'root', pivot: [0, 0.2, 0] },
      { name: 'wingL', parent: 'body', pivot: [0.22, 0.36, 0] },
      { name: 'wingR', parent: 'body', pivot: [-0.22, 0.36, 0] },
      { name: 'neck', parent: 'body', pivot: [0, 0.44, 0.07] },
      { name: 'scarf', parent: 'neck', pivot: [0.12, 0.47, 0.2] },
      { name: 'head', parent: 'neck', pivot: [0, 0.5, 0.09] },
    ],
    { build: buildDuck, pose: poseDuck, scale: 1.12, metrics: { height: 0.96, radius: 0.36 } },
  ),
};
