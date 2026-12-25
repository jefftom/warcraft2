// Brick designs for the spellcasters' halls: the Lamp House, a low stone house
// that wears an enormous street lantern for a hat, and the Witch Hut, which
// leans on roots over a pool of its own. Same rules as architecture.js and
// harbour.js. `halos` are soft lights in the air: { at, size, color }.

import { hash } from '../../../src/three/geo.js';
import { BRICK, BRICK_COLORS as C, PITCH, PLATE, brick, cyl, merge, rbox, sphere, torus } from './kit.js';
import { Site, hut, mixed, skull } from './site.js';
import { barrel, horn } from './shipkit.js';

const SLATE = '#4a6680';
const SLATE_DARK = '#33495e';
const IRON = '#2b2e33';
const AMBER = '#ff9d1c';
const PALE = '#ffd670';
const BREW = '#58e02a';
const BREW_PALE = '#c2ff6a';

/** Leans pieces placed in front of the middle, then turns them `a` round it. */
const round = (a, cx, cz, ...geos) => merge(geos).rotateY(a).translate(cx, 0, cz);

/** A corked bottle of something. */
function bottle(x, y, z, color, k = 1) {
  return merge([
    cyl(0.05 * k, 0.055 * k, 0.12 * k, 12, color, { x, y: y + 0.06 * k, z }),
    cyl(0.02 * k, 0.05 * k, 0.04 * k, 12, color, { x, y: y + 0.14 * k, z }),
    cyl(0.02 * k, 0.02 * k, 0.04 * k, 8, color, { x, y: y + 0.18 * k, z }),
    cyl(0.025 * k, 0.02 * k, 0.03 * k, 8, C.tan, { x, y: y + 0.21 * k, z }),
  ]);
}

// ---- the Lamp House ---------------------------------------------------------------

function lampHouse(tc) {
  const s = new Site(3);
  s.plates(0, 0, 15, 10, (x, z) => (hash(x * 5 + z * 3) < 0.4 ? C.darkGrey : C.lightGrey), 0, 5, (x, z) => x !== 5 || z !== 5);
  s.plates(0, 10, 5, 5, C.green);
  s.plates(5, 10, 5, 5, C.tan);
  s.plates(10, 10, 5, 5, C.darkTan);
  const y = PLATE;
  const cz = s.at(5.8);
  const glow = [];
  // A place on one of the eight walls: `out` from the middle, `along` to the side.
  const on = (k, out, along, h) => {
    const a = (k * Math.PI) / 4;
    return { x: Math.sin(a) * out + Math.cos(a) * along, y: h, z: cz + Math.cos(a) * out - Math.sin(a) * along, ry: a };
  };
  const A = 0.96; // from the middle to the face of a wall
  const COURSES = 4;
  const stone = mixed(C.lightGrey, C.white, 0.3, C.darkGrey);
  const isDoor = (k, c) => k === 0 && c < 3;
  const isWindow = (k, c) => [1, 2, 6, 7].includes(k) && (c === 1 || c === 2);
  for (let c = 0; c < COURSES; c++) {
    for (let k = 0; k < 8; k++) {
      if (isDoor(k, c)) continue;
      const lay = (w, along) => {
        const p = on(k, A - PITCH / 2, along, y + c * BRICK);
        s.add(brick(w, 1, 3, stone(c, k * 5 + w + along * 7), p.x, p.y, p.z, { ry: p.ry, studs: false }));
      };
      if (isWindow(k, c)) {
        lay(1, -0.3);
        lay(1, 0.3);
      } else if (c % 2) {
        lay(2, -0.2);
        lay(2, 0.2);
      } else lay(4, 0);
    }
  }
  // Pilasters hide the corners; warm panes between them.
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) * Math.PI) / 4;
    const r = A / Math.cos(Math.PI / 8) - 0.05;
    s.add(cyl(0.085, 0.095, COURSES * BRICK, 10, C.white, { x: Math.sin(a) * r, y: y + (COURSES * BRICK) / 2, z: cz + Math.cos(a) * r }), cyl(0.12, 0.12, 0.09, 10, C.darkGrey, { x: Math.sin(a) * r, y: y + 0.045, z: cz + Math.cos(a) * r }));
  }
  for (const k of [1, 2, 6, 7]) {
    const h = y + 2 * BRICK;
    s.add(rbox(0.38, 2 * BRICK - 0.01, 0.12, C.reddishBrown, on(k, A - 0.09, 0, h), 0.01), rbox(0.44, 0.04, 0.08, C.white, on(k, A, 0, h - BRICK - 0.01), 0.008));
    glow.push(rbox(0.13, 2 * BRICK - 0.1, 0.1, AMBER, on(k, A - 0.07, -0.08, h), 0.006), rbox(0.13, 2 * BRICK - 0.1, 0.1, AMBER, on(k, A - 0.07, 0.08, h), 0.006));
  }
  s.add(rbox(0.62, 3 * BRICK - 0.02, 0.1, C.reddishBrown, on(0, A - 0.1, 0, y + 1.5 * BRICK), 0.01), ...[-0.15, 0, 0.15].map((dx) => rbox(0.02, 3 * BRICK - 0.06, 0.11, C.brown, on(0, A - 0.095, dx, y + 1.5 * BRICK), 0.004)), sphere(0.03, C.yellow, on(0, A - 0.02, 0.2, y + 1.3 * BRICK), 8, 6));
  // Team colour runs round under the eaves and hangs to both sides of the door.
  const eaves = y + COURSES * BRICK;
  const oct = (r1, r0, h, color, yy) => cyl(r1, r0, h, 8, color, { y: yy + h / 2, z: cz, ry: Math.PI / 8 });
  s.add(oct(1.1, 1.06, 0.1, tc.main, eaves));
  for (const k of [-1, 1]) {
    const a = k * 0.5 * (Math.PI / 4);
    const r = 1.1;
    const at = (h, out) => ({ x: Math.sin(a) * (r + out), y: h, z: cz + Math.cos(a) * (r + out), ry: a });
    s.add(rbox(0.3, 0.04, 0.05, C.yellow, at(eaves + 0.02, 0), 0.01), rbox(0.24, 0.68, 0.026, tc.main, at(eaves - 0.33, 0), 0.008), rbox(0.25, 0.06, 0.032, C.yellow, at(eaves - 0.62, 0), 0.006), sphere(0.055, C.yellow, { ...at(eaves - 0.3, 0.008), sz: 0.4 }, 10, 8), cyl(0.004, 0.04, 0.1, 8, C.yellow, at(eaves - 0.21, 0.008)));
  }
  // Three layers of slate, with a rounded tile over every corner.
  let r = 1.22;
  for (let k = 0; k < 3; k++) {
    s.add(oct(r - 0.2, r, 0.15, k % 2 ? SLATE_DARK : SLATE, eaves + 0.1 + k * 0.14));
    s.add(...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => round(((i + 0.5) * Math.PI) / 4, 0, cz, cyl(0.03, 0.036, 0.24, 8, SLATE_DARK, { y: eaves + 0.18 + k * 0.14, z: r - 0.1, rx: -0.93 }))));
    r -= 0.19;
  }
  // The lantern: a street lamp's head as big as a room, wider at the top.
  const foot = eaves + 0.5;
  s.add(oct(0.56, 0.62, 0.08, IRON, foot), oct(0.5, 0.5, 0.05, C.yellow, foot + 0.08));
  const g0 = foot + 0.13;
  const G = 0.86;
  const lean = Math.atan2(0.17, G);
  glow.push(oct(0.58, 0.41, G, AMBER, g0));
  const bars = [];
  for (let k = 0; k < 8; k++) {
    bars.push(round(((k + 0.5) * Math.PI) / 4, 0, cz, cyl(0.03, 0.03, G + 0.03, 8, IRON, { y: g0 + G / 2, z: 0.5, rx: lean })));
    // Light gathers in the middle of each pane.
    glow.push(round((k * Math.PI) / 4, 0, cz, rbox(0.19, G * 0.62, 0.02, PALE, { y: g0 + G * 0.46, z: 0.452, rx: lean }, 0.008)));
  }
  s.add(...bars);
  const lid = g0 + G;
  s.add(oct(0.64, 0.62, 0.05, IRON, lid));
  s.add(oct(0.34, 0.66, 0.17, SLATE, lid + 0.05));
  s.add(oct(0.1, 0.32, 0.15, SLATE_DARK, lid + 0.22), torus(0.14, 0.034, C.yellow, { y: lid + 0.49, z: cz }), sphere(0.06, C.yellow, { y: lid + 0.37, z: cz }, 10, 8));
  // Two lamp posts by the path.
  for (const x of [3.6, 10.4]) {
    const px = s.at(x);
    const pz = s.at(13.6);
    s.add(cyl(0.07, 0.08, 0.06, 10, IRON, { x: px, y: y + 0.03, z: pz }), cyl(0.024, 0.03, 0.62, 8, IRON, { x: px, y: y + 0.34, z: pz }), cyl(0.09, 0.05, 0.03, 8, IRON, { x: px, y: y + 0.65, z: pz }), cyl(0.02, 0.11, 0.08, 8, IRON, { x: px, y: y + 0.83, z: pz }));
    glow.push(cyl(0.075, 0.055, 0.13, 8, AMBER, { x: px, y: y + 0.73, z: pz }), sphere(0.066, PALE, { x: px, y: y + 0.73, z: pz }, 8, 6));
  }
  // The workbench: bottles of every colour of oil, and a lantern being mended.
  const bx = s.at(12.6);
  const bz = s.at(12.2);
  const top = y + 0.3;
  s.add(rbox(0.8, 0.05, 0.36, C.tan, { x: bx, y: top, z: bz }, 0.012), ...[[-0.34, -0.13], [0.34, -0.13], [-0.34, 0.13], [0.34, 0.13]].map(([dx, dz]) => rbox(0.05, 0.28, 0.05, C.reddishBrown, { x: bx + dx, y: y + 0.14, z: bz + dz }, 0.008)));
  s.add(bottle(bx - 0.3, top + 0.025, bz - 0.07, C.transBlue, 1.15), bottle(bx - 0.14, top + 0.025, bz - 0.09, C.limeGreen), bottle(bx + 0.02, top + 0.025, bz - 0.06, C.orange, 1.2), bottle(bx - 0.2, top + 0.025, bz + 0.08, C.pink, 0.8));
  s.add(cyl(0.07, 0.075, 0.03, 8, C.yellow, { x: bx + 0.26, y: top + 0.04, z: bz }), cyl(0.02, 0.08, 0.05, 8, C.yellow, { x: bx + 0.26, y: top + 0.21, z: bz }), torus(0.035, 0.01, C.yellow, { x: bx + 0.26, y: top + 0.26, z: bz }));
  glow.push(cyl(0.06, 0.05, 0.13, 8, AMBER, { x: bx + 0.26, y: top + 0.12, z: bz }));
  // Casks of lamp oil, and a hedge.
  for (const [x, z, k] of [[0.8, 11.2, 0], [1.95, 11.5, 0], [1.4, 11.3, 1]]) s.add(barrel(s.at(x), y + k * 0.23, s.at(z), { r: 0.105, h: 0.23, color: C.reddishBrown, hoop: C.yellow, lid: C.darkGrey }));
  s.add(sphere(0.14, C.brightGreen, { x: s.at(0.9), y: y + 0.12, z: s.at(13.6) }, 12, 8), sphere(0.1, C.green, { x: s.at(1.8), y: y + 0.09, z: s.at(13.8) }, 10, 8));
  s.flag(14.2, 0.6, y, 1.5, tc, 1.2);
  s.flag(0.2, 0.6, y, 1.5, tc, 1.2);
  return {
    ...s.done(3.1),
    movers: [{ geometry: merge(glow), at: [0, 0, 0], glow: true }],
    halos: [{ at: [0, g0 + G * 0.35, cz + 0.2], size: 1.9, color: [1, 0.45, 0.06, 0.24] }],
  };
}

// ---- the Witch Hut ------------------------------------------------------------------

/** A clump of bulrushes. */
function reeds(s, x, z, y, n, h) {
  const geos = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2.4;
    const px = s.at(x) + Math.cos(a) * 0.05 * Math.sqrt(i + 1);
    const pz = s.at(z) + Math.sin(a) * 0.05 * Math.sqrt(i + 1);
    const tall = h * (0.75 + hash(i * 5 + x) * 0.45);
    const t = { rx: Math.sin(a) * 0.12, rz: -Math.cos(a) * 0.12 };
    geos.push(cyl(0.009, 0.013, tall, 5, i % 2 ? C.olive : C.limeGreen, { x: px, y: y + tall / 2, z: pz, ...t }));
    if (i % 2 === 0) geos.push(cyl(0.026, 0.026, 0.11, 8, C.brown, { x: px + Math.cos(a) * tall * 0.06, y: y + tall, z: pz + Math.sin(a) * tall * 0.06, ...t }));
    else geos.push(rbox(0.035, tall * 0.8, 0.012, C.green, { x: px, y: y + tall * 0.4, z: pz, ry: a, rx: 0.25 }, 0.005));
  }
  return s.add(...geos);
}

function witchHut(tc) {
  const s = new Site(3);
  s.plates(0, 0, 15, 15, (x, z) => [C.darkGreen, '#3b4a2a', C.brown][Math.floor(hash(x * 3 + z * 11) * 3)]);
  const y = PLATE;
  const glow = [];
  // The pool: round plates of dark water that run out from under the hut.
  for (const [x, z, r, k] of [[7, 5.4, 1.12, 0], [3.4, 9.6, 0.62, 1], [10.6, 8.2, 0.5, 2], [5.6, 11.6, 0.42, 3]]) {
    s.add(cyl(r, r, 0.05, 28, '#16301f', { x: s.at(x), y: y + 0.024 + k * 0.004, z: s.at(z) }), cyl(r * 0.8, r * 0.8, 0.05, 28, '#1f4527', { x: s.at(x), y: y + 0.03 + k * 0.004, z: s.at(z) }));
  }
  for (const [x, z, r] of [[2.4, 9.4, 0.13], [4.8, 11.4, 0.1], [3.8, 8.6, 0.08]]) s.add(cyl(r, r, 0.02, 14, C.brightGreen, { x: s.at(x), y: y + 0.075, z: s.at(z) }), sphere(r * 0.3, C.pink, { x: s.at(x), y: y + 0.1, z: s.at(z) }, 8, 6));
  // Roots for legs, gripping the ground all round.
  const cx = 7;
  const czs = 5.2;
  const LIFT = 0.68;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.25;
    const thick = 0.075 + (i % 3) * 0.012;
    const [dx, dz] = [Math.sin(a), Math.cos(a)];
    s.add(
      cyl(thick, thick * 1.05, 0.5, 10, C.reddishBrown, { x: s.at(cx) + dx * 0.72, y: y + 0.47, z: s.at(czs) + dz * 0.72, rx: -dz * 0.35, rz: dx * 0.35 }),
      cyl(thick * 1.05, thick * 0.7, 0.34, 10, C.brown, { x: s.at(cx) + dx * 0.9, y: y + 0.15, z: s.at(czs) + dz * 0.9, rx: dz * 0.55, rz: -dx * 0.55 }),
      sphere(thick * 1.2, C.reddishBrown, { x: s.at(cx) + dx * 0.82, y: y + 0.27, z: s.at(czs) + dz * 0.82 }, 10, 8),
    );
  }
  // The hut is built straight, then tipped over a little: nobody here owns a level.
  const h = new Site(3);
  const thatch = { main: '#b8964a', dark: '#8d6f35' };
  const wall = PLATE;
  for (let z = 0; z < 11; z++) {
    const w = Math.sqrt(Math.max(0.5, 5.4 ** 2 - (z - 5) ** 2)) * 2;
    h.add(rbox(w * PITCH, PLATE, PITCH - 0.012, z % 2 ? '#54301b' : C.brown, { x: h.at(cx), y: PLATE / 2, z: h.at(z + czs - 5) }, 0.012));
  }
  h.block(6, 8, 3, 1, 9, C.black, wall, false);
  const COURSES = 3;
  const R = 4.2;
  const eaves = wall + COURSES * BRICK;
  const roof = hut(h, cx, czs, R, COURSES, wall, thatch, { rings: 3, pitch: 0.3, door: true });
  // Straw sticks out all round the eaves.
  const straw = [];
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    straw.push(cyl(0.05, 0.006, 0.17, 5, i % 3 ? thatch.dark : C.tan, { x: h.at(cx) + Math.sin(a) * 1.0, y: eaves - 0.05, z: h.at(czs) + Math.cos(a) * 1.0, rx: -Math.cos(a) * 0.35, rz: Math.sin(a) * 0.35 }));
  }
  h.add(...straw);
  // Hides in team colour are lashed over the thatch.
  for (const [a, w] of [[-0.62, 0.44], [0.66, 0.4], [2.3, 0.5], [-2.3, 0.5]]) {
    const lie = { y: eaves + 0.36, z: 0.76, rx: 0.8 };
    h.add(round(a, h.at(cx), h.at(czs), rbox(w, 0.035, 0.6, tc.main, lie, 0.012), rbox(w + 0.01, 0.042, 0.07, tc.light, { ...lie, y: eaves + 0.17, z: 0.945 }, 0.01), ...[-1, 1].map((k) => sphere(0.03, C.bone, { x: k * w * 0.4, y: eaves + 0.555, z: 0.6 }, 8, 6))));
  }
  // The tip droops to one side; a bottle dangles from it.
  h.add(cyl(0.12, 0.19, 0.26, 14, thatch.main, { x: h.at(cx) + 0.03, y: roof + 0.05, z: h.at(czs), rz: -0.3 }), cyl(0.065, 0.125, 0.24, 14, thatch.dark, { x: h.at(cx) + 0.14, y: roof + 0.24, z: h.at(czs), rz: -0.75 }), cyl(0.01, 0.07, 0.24, 14, thatch.main, { x: h.at(cx) + 0.33, y: roof + 0.32, z: h.at(czs), rz: -1.35 }));
  h.add(cyl(0.006, 0.006, 0.2, 5, C.black, { x: h.at(cx) + 0.43, y: roof + 0.23, z: h.at(czs) }));
  const dangling = sphere(0.075, BREW, { x: h.at(cx) + 0.43, y: roof + 0.08, z: h.at(czs) }, 12, 8);
  // Antlers over the door, a curtain across half of it, green light within.
  const front = h.at(czs) + R * PITCH;
  for (const k of [-1, 1]) {
    h.add(horn(h.at(cx) + k * 0.1, eaves + 0.03, front + 0.2, 0.42, { rz: -k * 0.9, bend: k * 0.3, thick: 0.075 }), horn(h.at(cx) + k * 0.26, eaves + 0.14, front + 0.2, 0.2, { rz: k * 0.1, thick: 0.1 }));
    h.add(cyl(0.05, 0.06, COURSES * BRICK, 8, C.darkTan, { x: h.at(cx) + k * 0.31, y: wall + (COURSES * BRICK) / 2, z: front + 0.02 }));
  }
  h.add(rbox(0.26, 0.6, 0.04, tc.main, { x: h.at(cx) - 0.15, y: wall + 0.36, z: front + 0.06, ry: 0.1 }, 0.014), rbox(0.27, 0.06, 0.045, tc.light, { x: h.at(cx) - 0.15, y: wall + 0.1, z: front + 0.06, ry: 0.1 }, 0.01));
  const within = [rbox(0.2, 0.42, 0.02, '#2f8a24', { x: h.at(cx) + 0.12, y: wall + 0.24, z: front + 0.03 }, 0.006), dangling];
  for (const a of [-1.15, 1.15]) {
    const at = (r) => ({ x: h.at(cx) + Math.sin(a) * r, y: wall + 0.4, z: h.at(czs) + Math.cos(a) * r, ry: a });
    h.add(torus(0.13, 0.03, C.darkTan, at(R * PITCH + 0.03)));
    within.push(cyl(0.12, 0.12, 0.05, 14, BREW, { ...at(R * PITCH), rx: Math.PI / 2, ry: 0, rz: -a }));
  }
  const tip = (g) => g.translate(-s.at(cx), 0, -s.at(czs)).rotateZ(-0.075).rotateX(0.03).translate(s.at(cx), y + LIFT, s.at(czs));
  for (const g of h.pieces) s.add(tip(g));
  glow.push(...within.map(tip));
  // Steps up to the door, each at its own angle.
  for (let i = 0; i < 4; i++) s.add(rbox(0.56 - (i % 2) * 0.06, 0.05, 0.17, i % 2 ? C.brown : C.reddishBrown, { x: s.at(cx) + (i % 2 ? 0.03 : -0.02), y: y + 0.14 + i * 0.14, z: s.at(12.4 - i * 0.85), ry: (i % 2 ? 1 : -1) * 0.12, rz: (hash(i * 9) - 0.5) * 0.16 }, 0.014));
  for (const k of [-1, 1]) s.add(cyl(0.03, 0.035, 0.95, 8, C.brown, { x: s.at(cx) + k * 0.2, y: y + 0.33, z: s.at(11), rx: -0.86 }));
  // The cauldron, always on the boil.
  const px = s.at(11.7);
  const pz = s.at(11.5);
  const rim = y + 0.62;
  s.log(11.7, 11.1, y, 4, 0.06, false).log(11.7, 12, y, 4, 0.06, false);
  s.flame(10.6, 11.9, y + 0.03, 1.2);
  s.flame(12.8, 11.9, y + 0.03, 1.2);
  s.flame(11.7, 12.2, y + 0.03, 1.4);
  s.add(sphere(0.38, IRON, { x: px, y: y + 0.36, z: pz, sy: 0.7 }, 22, 14), cyl(0.36, 0.33, 0.1, 22, IRON, { x: px, y: rim - 0.02, z: pz }), torus(0.35, 0.045, C.darkGrey, { x: px, y: rim + 0.03, z: pz, rx: Math.PI / 2 }), ...[-1, 1].map((k) => torus(0.08, 0.02, C.darkGrey, { x: px + k * 0.4, y: rim - 0.08, z: pz })), ...[-1, 1].map((k) => cyl(0.04, 0.025, 0.2, 8, IRON, { x: px + k * 0.24, y: y + 0.1, z: pz + 0.16, rz: k * 0.25 })));
  s.add(cyl(0.02, 0.024, 0.75, 8, C.tan, { x: px + 0.2, y: rim + 0.24, z: pz - 0.1, rz: -0.45, rx: -0.2 }));
  glow.push(cyl(0.325, 0.325, 0.03, 22, BREW, { x: px, y: rim + 0.025, z: pz }), cyl(0.2, 0.2, 0.03, 18, BREW_PALE, { x: px - 0.03, y: rim + 0.032, z: pz + 0.03 }));
  // Bottles hung out to ripen between two crooked posts.
  for (const [x, lean] of [[0.8, 0.1], [4.4, -0.12]]) s.add(cyl(0.035, 0.05, 0.95, 8, C.brown, { x: s.at(x), y: y + 0.46, z: s.at(13.4), rz: lean }));
  s.add(cyl(0.025, 0.025, 0.84, 8, C.reddishBrown, { x: s.at(2.6), y: y + 0.88, z: s.at(13.4), rz: Math.PI / 2 + 0.05 }));
  for (const [x, color, k] of [[1.4, C.orange, 1.1], [2.6, null, 1.25], [3.7, C.transBlue, 1]]) {
    const at = [s.at(x), y + 0.44, s.at(13.4)];
    s.add(cyl(0.006, 0.006, 0.22, 5, C.black, { x: at[0], y: y + 0.77, z: at[2] }));
    if (color) s.add(bottle(...at, color, k));
    else glow.push(bottle(...at, BREW, k));
  }
  skull(s, 0.8, 13.5, y + 1.05, 0.9);
  // Bulrushes, and toadstools as big as stools.
  reeds(s, 0.8, 7.6, y, 7, 0.75);
  reeds(s, 13.6, 5.2, y, 7, 0.85);
  reeds(s, 13.4, 1.2, y, 5, 0.6);
  reeds(s, 0.9, 1.4, y, 6, 0.7);
  for (const [x, z, k] of [[13.8, 8.6, 1], [13, 9.1, 0.65], [8.8, 13.8, 0.7], [0.6, 10.9, 0.8]]) s.add(cyl(0.035 * k, 0.05 * k, 0.16 * k, 8, C.white, { x: s.at(x), y: y + 0.08 * k, z: s.at(z) }), sphere(0.13 * k, C.orange, { x: s.at(x), y: y + 0.15 * k, z: s.at(z), sy: 0.62 }, 12, 8), ...[0, 2.1, 4.2].map((a) => sphere(0.028 * k, C.white, { x: s.at(x) + Math.cos(a) * 0.07 * k, y: y + 0.215 * k, z: s.at(z) + Math.sin(a) * 0.07 * k }, 6, 5)));
  s.flag(14.2, 13.8, y, 1.25, tc, 1.2);
  s.smoke.push([px, rim + 0.15, pz, [0.5, 0.85, 0.35, 0.5]]);
  // Bubbles swell in the brew and burst, faster while a witch is in training.
  const bubble = (dx, dz, r, off) => ({
    geometry: merge([sphere(r, BREW_PALE, {}, 12, 8), sphere(r * 0.25, '#f4ffd8', { x: -r * 0.4, y: r * 0.72, z: r * 0.35 }, 6, 5)]),
    at: [px + dx, rim + 0.03, pz + dz],
    glow: true,
    move: (mesh, clock, b) => {
      const k = (clock * (b.queue.length ? 1.3 : 0.55) + off + b.id * 0.13) % 1;
      mesh.scale.setScalar(Math.max(0.001, k < 0.86 ? Math.sin((k / 0.86) * 1.5) : 1 - (k - 0.86) / 0.05));
    },
  });
  return {
    ...s.done(2.75),
    movers: [{ geometry: merge(glow), at: [0, 0, 0], glow: true }, bubble(-0.13, 0.08, 0.12, 0), bubble(0.12, 0.12, 0.09, 0.45)],
    halos: [{ at: [px, rim + 0.12, pz], size: 1.5, color: [0.25, 0.9, 0.1, 0.3] }],
  };
}

export const human = { sanctum: lampHouse };
export const orc = { sanctum: witchHut };
