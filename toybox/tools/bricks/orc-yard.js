// The rest of the Grumblins' town: the Splash Dock, the Junk Factory, the Dragon Den, the
// Soup Kitchen and the Bubble Pump. See orc-town.js.

import { BRICK, CRAYONS, PITCH, PLATE, T, TURN, Toy, ball, bend, biscuit, blob, box, brick, can, cog, disc, duckling, egg, eye, eyes, fork, hash, hoop, knob, knobs, merge, mix, pencil, pick, pillow, pipe, put, rod, slab, snack, spike, spoon, spring, turned, word } from './toy-kit.js';

const { sin, cos, PI } = Math;
const DEEP = -0.42; // how far down piles go
const QUAY = 0.07; // underside of a deck: clear of the grass and of the waves

/** Ice-lolly sticks laid side by side on piles; returns the deck's top. */
export function sticks(s, colors, pile, { x0 = -s.N / 10, x1 = s.N / 10, z0 = -s.N / 10, z1 = s.N / 10, wide = 0.2 } = {}) {
  for (const x of [x0 + 0.14, (x0 + x1) / 2, x1 - 0.14]) for (const z of [z0 + 0.14, (z0 + z1) / 2, z1 - 0.14]) s.add(rod(0.1, QUAY - DEEP, pile, { x, y: (QUAY + DEEP) / 2, z }, 10));
  const n = Math.round((z1 - z0) / wide);
  for (let i = 0; i < n; i++) {
    const L = x1 - x0 + (hash(i * 11) - 0.5) * 0.12;
    const w = wide - 0.012;
    const color = colors[Math.floor(hash(i * 13) * colors.length)];
    const end = (k) => turned([[w / 2, 0], [w / 2, PLATE - 0.02], [w / 2 - 0.014, PLATE - 0.006], [0, PLATE - 0.006]], color, { x: (k * (L - w)) / 2 }, 7, { from: k > 0 ? 0 : PI, arc: PI, sharp: 0.99 });
    s.add(put([box(L - w, PLATE - 0.006, w, color), end(1), end(-1)], { x: (x0 + x1) / 2 + (hash(i * 5) - 0.5) * 0.06, y: QUAY, z: z0 + (i + 0.5) * wide }));
  }
  return QUAY + PLATE;
}

// ---- the Splash Dock ---------------------------------------------------------------------------

/** Half of what a bathtub is made of, for `turned` with sz: an oval bowl, W wide at the rim. */
const tub = (W, H, color, inside) => {
  const line = [[0.5, 0], [0.62, 0.04], [0.86, 0.5], [0.95, 0.92], [1.06, 0.97], [1.06, 1.04], [0.98, 1.05], [0.9, 0.96], [0.8, 0.5], [0.6, 0.2], [0, 0.17]].map(([a, b]) => [(a * W) / 2, b * H]);
  return [turned(line.slice(0, 5), color, {}, 26, { sharp: 0.3 }), turned(line.slice(4, 8), T.white, {}, 26, { sharp: 0.3 }), turned(line.slice(7), inside, {}, 26, { sharp: 0.3 })];
};

function shipyard(tc) {
  const s = new Toy(3);
  const y = sticks(s, [T.plank, T.caramel, T.pick, T.barkLight], T.barkDark);
  // The hut under a beach umbrella's worth of tiles.
  const [hx, hz] = [-0.78, -0.72];
  s.round(hx, hz, 0.56, y, 4, 7, mix(T.barkLight, T.bark, T.caramel, T.sky), { studs: false, hole: (a, c) => Math.abs(a - 0.35) < 0.36 && c < 3 });
  s.add(put(box(0.42, 0.7, 0.05, T.barkDark, { z: 0.46 }), { x: hx, y, z: hz, ry: 0.35 }), put([hoop(0.13, 0.045, T.white, { rx: PI / 2 }, 14, 6), ...[0, 1, 2, 3].map((i) => put(slab(0.1, 0.05, 0.105, T.orange, { x: 0.13 }, 0.02), { rz: (i * PI) / 2 }))], { x: hx - 0.22, y: y + 0.55, z: hz + 0.57, ry: -0.4 }));
  const eaves = y + 4 * BRICK;
  const peak = s.tiles(hx, hz, 0.9, 0.12, eaves - 0.04, 0.72, 4, 10, (k, i) => (i % 2 ? tc.main : k % 2 ? tc.dark : tc.main));
  s.add(ball(0.1, T.yellow, { x: hx, y: peak + 0.04, z: hz }, 12));
  // The ship of the week: a bathtub with lion's feet, still on its rollers.
  const [tx, tz] = [0.68, 0.18];
  for (const z of [-0.4, 0.2, 0.72]) s.add(pencil(1.15, 0.075, CRAYONS[z < 0 ? 5 : z < 0.5 ? 1 : 3], { x: tx, y: y + 0.075, z: tz + z }, { flat: true }));
  for (const [x, z] of [[-0.3, -0.5], [0.3, -0.5], [-0.3, 0.5], [0.3, 0.5]]) s.add(ball(0.09, T.gold, { x: tx + x, y: y + 0.21, z: tz + z }, 10), rod(0.04, 0.16, T.gold, { x: tx + x * 0.92, y: y + 0.3, z: tz + z * 0.92, rz: x > 0 ? -0.4 : 0.4 }, 8));
  const oval = (g) => g.scale(1, 1, 1.72).translate(tx, y + 0.24, tz);
  s.each(...tub(0.92, 0.52, tc.main, T.white).map(oval));
  // The mast is a loo brush's better brother; the sail was a towel this morning.
  s.add(rod(0.035, 1.55, T.pick, { x: tx, y: y + 1.1, z: tz - 0.1 }, 8), rod(0.026, 1.1, T.pick, { x: tx, y: y + 1.68, z: tz - 0.07, rz: PI / 2 }, 7));
  for (let i = 0; i < 5; i++) s.add(slab(0.92, 0.17, 0.03, i % 2 ? T.white : tc.main, { x: tx, y: y + 1.58 - i * 0.165, z: tz - 0.02 + sin(i * 0.8) * 0.12, rx: (i - 2) * 0.2 }, 0.008));
  s.add(pipe([[tx, y + 0.7, tz - 0.82], [tx, y + 0.96, tz - 0.8], [tx, y + 1.0, tz - 0.66], [tx, y + 0.9, tz - 0.6]], 0.045, 0.04, T.steel, { segs: 8 }), ...[-1, 1].map((k) => put([rod(0.03, 0.08, T.steel, {}, 7), ball(0.045, k < 0 ? T.berry : T.sky, { y: 0.05 }, 8)], { x: tx + k * 0.12, y: y + 0.8, z: tz - 0.8 })));
  // A fishing rod for a crane, with the captain on the hook.
  s.each(pipe([[-0.12, y, -1.3], [-0.1, y + 1.0, -1.1], [-0.12, y + 1.75, -0.6], [-0.2, y + 1.98, 0.15], [-0.26, y + 1.86, 0.66]], 0.055, 0.02, T.barkLight, { segs: 8, steps: 14 }), put([rod(0.12, 0.09, T.steel, { rz: PI / 2 }, 14), rod(0.02, 0.2, T.black, { x: 0.12, rx: 0.5 }, 6)], { x: -0.02, y: y + 0.5, z: -1.24 }));
  s.move('swingDuck', [-0.26, y + 1.86, 0.66], rod(0.008, 0.92, T.white, { y: -0.46 }, 4), hoop(0.12, 0.016, T.white, { y: -0.98 }, 12, 4), duckling({ y: -1.22, k: 1.15 }));
  // Soap, a sponge, a scrubbing brush, bubbles.
  s.add(pillow(0.4, 0.16, 0.26, 0.05, T.yellow, { x: -1.1, y: y + 0.08, z: 0.62, ry: 0.4 }), ...[0, 1, 2, 3, 4, 5].map((i) => ball(0.025, '#c99a14', { x: -1.1 + (hash(i) - 0.5) * 0.28, y: y + 0.155, z: 0.62 + (hash(i * 3) - 0.5) * 0.16, sy: 0.4 }, 6)));
  s.add(put([pillow(0.44, 0.09, 0.2, 0.04, T.plank, { y: 0.16 }), ...Array.from({ length: 15 }, (_, i) => rod(0.02, 0.12, T.white, { x: -0.16 + (i % 5) * 0.08, y: 0.06, z: -0.06 + Math.floor(i / 5) * 0.06 }, 5))], { x: -0.92, y, z: 1.18, ry: -0.35 }));
  s.add(pillow(0.3, 0.13, 0.2, 0.055, T.pink, { x: -0.2, y: y + 0.065, z: 1.22, ry: 0.3 }), ...[[-0.36, 1.08, 0.07], [-0.1, 1.05, 0.05], [-0.42, 1.24, 0.05], [-0.24, 0.98, 0.045]].map(([x, z, r]) => ball(r, '#dff4ff', { x, y: y + r * 0.8, z }, 9)));
  for (const [x, z] of [[-1.36, 1.36], [1.36, 1.36], [1.36, -1.36]]) s.add(rod(0.085, 0.3, T.barkDark, { x, y: y + 0.15, z }, 9), put(ball(0.1, T.cream, {}, 9), { x, y: y + 0.31, z }));
  s.pennant(1.3, -1.28, y, 1.6, tc, 1.2, fork(1.65));
  s.fires([-0.7, 1.35, -0.6], [-0.1, 1.2, -0.7], [0.86, 0.6, 0.2]);
  return s.done(2.2);
}

// ---- the Junk Factory ------------------------------------------------------------------------------

function foundry(tc) {
  const s = new Toy(3);
  s.plates(0, 0, 15, 15, (x, z) => (z < 10 ? T.greyDark : hash(x + z * 3) < 0.5 ? T.barkLight : T.greyDark), 0, 5, (x, z) => z > 5 || x > 5);
  const y = PLATE;
  // Walls from whatever was in the box.
  const odd = mix(T.bark, T.greyDark, T.orange, T.lime, T.sky, T.barkLight, T.yellow, T.grey);
  const maw = (x, z, c) => z === 7 && x >= 4 && x <= 7 && c >= 1 && c <= 2;
  s.walls(1, 1, 10, 7, 5, y, odd, maw);
  const front = s.at(7) + PITCH / 2;
  // A face: it eats bricks. The belt is its tongue.
  const mx = s.at(5.5);
  s.add(box(0.8, 0.5, 0.05, '#1a1013', { x: mx, y: y + BRICK, z: front - 0.24 }), ...[-1, 1].map((k) => slab(0.06, 0.5, 0.08, T.steelDark, { x: mx + k * 0.42, y: y + 2 * BRICK, z: front })), slab(0.92, 0.07, 0.1, T.steelDark, { x: mx, y: y + 3 * BRICK + 0.02, z: front }));
  s.each(...[-0.26, -0.02, 0.24].map((x, i) => put(spike(0.1, 0.19, i === 1 ? T.gold : T.bone, { sz: 0.6 }, 4), { x: mx + x, y: y + 3 * BRICK, z: front + 0.02, rx: PI })));
  for (const [k, r] of [[-1, 0.21], [1, 0.27]]) {
    const at = [mx + k * 0.36, y + 4.35 * BRICK, front + 0.03];
    const [white, black] = eye(r, { look: [0.06, -0.12] });
    s.add(put([rod(r * 1.14, 0.08, T.steelDark, { rx: PI / 2 }, 16), white], { x: at[0], y: at[1], z: at[2], rx: -0.4 }));
    s.move(k < 0 ? 'lookA' : 'lookB', at, put(black, { rx: -0.4 }));
  }
  // Saw-tooth roofs.
  const eaves = y + 5 * BRICK;
  s.plates(0, 0, 12, 9, T.barkDark, eaves, 6, false);
  for (let i = 0; i < 3; i++) {
    const x = s.at(1.5 + i * 4);
    for (let k = 0; k < 2; k++) {
      const [w, h] = [0.78, 0.46];
      const z = s.at(2 + k * 4.5) - 0.05;
      const m = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [w / 2 - 0.1, h], [-w / 2, 0.06]];
      s.add(wedge(m, 0.88, k ? tc.main : tc.dark).translate(x, eaves + PLATE, z), slab(0.05, h * 0.7, 0.7, '#ffe08a', { x: x + w / 2, y: eaves + PLATE + h * 0.48, z }, 0.01));
    }
  }
  // Chimneys of old tins.
  for (const [x, z, n, r] of [[1.12, -1.12, 4, 0.22], [0.74, -1.22, 3, 0.17]]) {
    for (let i = 0; i < n; i++) s.add(can(r, 0.62, { x, y: y + i * 0.62, z, ry: i }, { label: [null, T.orange, null, T.lime][i], lid: i < n - 1 }));
    s.puffs(x, y + n * 0.62 + 0.1, z, 1);
  }
  // The belt and its breakfast.
  const [z0, z1, h0, h1] = [front - 0.1, 1.42, y + 0.34, y + 0.14];
  const L = Math.hypot(z1 - z0, h1 - h0);
  const tilt = Math.atan2(h0 - h1, z1 - z0);
  const on = (d, up = 0) => ({ x: mx, y: h0 + (h1 - h0) * d + up, z: z0 + (z1 - z0) * d });
  for (const d of [0.2, 0.55, 0.92]) s.add(...[-1, 1].map((k) => slab(0.06, on(d).y - y, 0.06, T.steelDark, { ...on(d), x: mx + k * 0.3, y: (on(d).y + y) / 2 - 0.03 })));
  s.add(slab(0.62, 0.07, L, T.ironDark, { ...on(0.5), rx: tilt }), ...[-1, 1].map((k) => slab(0.05, 0.11, L, T.yellow, { ...on(0.5, 0.01), x: mx + k * 0.33, rx: tilt }, 0.012)), rod(0.075, 0.66, T.steel, { ...on(1), rz: PI / 2 }, 12));
  for (let i = 0; i < 9; i++) s.add(slab(0.56, 0.02, 0.025, T.greyDark, { ...on(0.06 + i * 0.11, 0.04), rx: tilt }, 0.004));
  const lie = (d, x, g, more = {}) => s.add(put(g, { ...on(d, 0.045), x: mx + x, rx: tilt, ...more }));
  lie(0.12, 0.05, brick(2, 2, 3, T.sky, 0, 0, 0), { ry: 0.4 });
  lie(0.36, -0.08, duckling(), { ry: 0.7 });
  lie(0.56, 0.1, brick(2, 1, 3, T.lime, 0, 0, 0), { ry: -0.3 });
  lie(0.72, -0.12, [rod(0.07, 0.2, T.pinkDark, { y: 0.1 }, 10), put(rod(0.07, 0.2, T.pinkDark, {}, 10), { y: 0.06, z: 0.09, rx: PI / 2 }), ball(0.07, T.white, { y: 0.06, z: 0.19 }, 9), rod(0.074, 0.04, T.white, { y: 0.19 }, 10)], { ry: 0.5 });
  lie(0.92, 0.08, brick(1, 1, 3, T.orange, 0, 0, 0), { ry: 0.2 });
  // Cogs: the big one turns, the small one only looks as if.
  s.add(rod(0.05, 0.5, T.steelDark, { x: 1.02, y: y + 0.78, z: 0.16, rx: PI / 2 }, 8), slab(0.12, 0.8, 0.1, T.barkDark, { x: 1.02, y: y + 0.4, z: 0.1 }), put(cog(0.24, 9, T.orange, T.steel, 0.09), { x: 0.66, y: y + 1.16, z: front + 0.1, rz: 0.2 }));
  s.move('spin', [1.02, y + 0.78, 0.38], cog(0.47, 14, T.yellow, T.steel, 0.12));
  // The heap outside.
  const heap = [
    [brick(4, 2, 3, T.caramel), { x: 0.98, z: 0.95, ry: 0.5 }], [brick(2, 2, 3, T.lime), { x: 1.24, z: 0.72, ry: -0.3 }], [can(0.13, 0.28), { x: 0.68, y: 0.13, z: 1.14, rx: PI / 2, rz: 0.5 }], [brick(2, 3, 3, T.sky), { x: 1.0, y: BRICK, z: 0.9, ry: -0.2, rx: 0.12 }],
    [spring(0.07, 0.34, 4), { x: 1.28, y: 0.2, z: 0.98, rz: -0.6 }], [fork(0.6), { x: 0.86, y: 0.3, z: 0.98, rz: 0.7, rx: -0.3 }], [turned([[0.14, 0], [0.15, 0.02], [0.14, 0.05], [0.09, 0.03], [0, 0.03]], T.pinkDark, {}, 14), { x: 1.16, y: 0.02, z: 1.28 }], [cog(0.13, 8, T.steelDark, T.iron, 0.05), { x: 0.62, y: 0.03, z: 0.84, rx: -PI / 2 }],
    [merge(ball(0.11, '#fff3b0', { y: 0.12 }, 12), rod(0.05, 0.1, T.steelDark, {}, 9)), { x: 1.04, y: 0.5, z: 0.88, rz: 0.5 }], [pick(0.4, {}, 0.03), { x: 1.3, y: 0.02, z: 1.2, rx: 0.9, rz: 0.8 }],
  ];
  for (const [g, t] of heap) s.add(put(g, { ...t, y: y + (t.y || 0) }));
  s.add(can(0.17, 0.34, { x: -1.22, y, z: 0.5 }, { label: T.lime }), can(0.17, 0.34, { x: -0.98, y, z: 0.86 }, { label: T.orange }), can(0.15, 0.3, { x: -1.24, y: y + 0.15, z: 1.05, rz: PI / 2, ry: 0.4 }));
  s.pennant(-1.36, 1.34, y, 1.45, tc, 1.35);
  s.places.forge = [mx, y + 2 * BRICK, front + 0.05];
  s.fires([-0.42, 1.4, 0.1], [-0.9, 1.4, -0.6], [0.2, 1.5, -0.4]);
  return s.done(2.4);
}

/** A slab with the outline `m` in the XY plane, `d` deep along Z about the middle. */
export function wedge(m, d, color) {
  const geos = [];
  const n = m.length;
  // Built from the lathe's own parts would be round, so: one sheet to a side, and two ends.
  const p = [];
  const q = [];
  const tri = (a, b, c, nn) => { p.push(...a, ...b, ...c); q.push(...nn, ...nn, ...nn); };
  for (let i = 0; i < n; i++) {
    const [[x0, y0], [x1, y1]] = [m[i], m[(i + 1) % n]];
    const l = Math.hypot(x1 - x0, y1 - y0);
    const nn = [(y1 - y0) / l, -(x1 - x0) / l, 0];
    tri([x0, y0, d / 2], [x1, y1, -d / 2], [x1, y1, d / 2], nn);
    tri([x0, y0, d / 2], [x0, y0, -d / 2], [x1, y1, -d / 2], nn);
  }
  for (let i = 1; i < n - 1; i++) {
    tri([...m[0], d / 2], [...m[i], d / 2], [...m[i + 1], d / 2], [0, 0, 1]);
    tri([...m[0], -d / 2], [...m[i + 1], -d / 2], [...m[i], -d / 2], [0, 0, -1]);
  }
  const g = box(0.1, 0.1, 0.1, color);
  const c = g.attributes.color;
  const Attr = c.constructor;
  g.setAttribute('position', new Attr(new Float32Array(p), 3));
  g.setAttribute('normal', new Attr(new Float32Array(q), 3));
  g.setAttribute('color', new Attr(new Float32Array(p.length).map((_, i) => c.array[i % 3]), 3));
  geos.push(g);
  return merge(geos);
}

// ---- the Dragon Den ------------------------------------------------------------------------------------

const DRAGON = '#46b99a';
const DRAGON_DARK = '#2f9079';
const BELLY = '#ffe39a';

/** A wing spread out to one side (k), seen best from above. */
function wing(k, tc) {
  const ribs = [[0.9, 0.62, -0.5], [1.12, 0.5, 0.05], [1.02, 0.28, 0.58], [0.62, 0.08, 0.86]];
  const root = [0.12, 0, 0];
  const geos = [];
  ribs.forEach(([x, h, z], i) => geos.push(pipe([[0.05, 0, 0], [x * 0.55, h * 0.85, z * 0.5], [x, h, z]], 0.05, 0.022, DRAGON_DARK, { segs: 7, steps: 5 })));
  // Skin between the ribs, hanging a little, scalloped at the edge.
  const N = 5;
  for (let i = 0; i < ribs.length - 1; i++) {
    const [A, B] = [ribs[i], ribs[i + 1]];
    const at = (u, v) => {
      const e = [0, 1, 2].map((j) => A[j] + (B[j] - A[j]) * v);
      const pull = u * (1 - 0.2 * sin(v * PI));
      const bow = 4 * u * (1 - u) * 0.18;
      return [root[0] + (e[0] - root[0]) * pull, (e[1] * pull) + e[1] * bow - sin(v * PI) * u * 0.05, e[2] * pull];
    };
    for (let a = 0; a < N; a++) for (let b = 0; b < 4; b++) {
      const [p0, p1, p2, p3] = [at(a / N, b / 4), at(a / N, (b + 1) / 4), at((a + 1) / N, (b + 1) / 4), at((a + 1) / N, b / 4)];
      geos.push(sheet4(p0, p1, p2, p3, i === 1 ? tc.light : tc.main));
    }
  }
  const g = merge(geos);
  if (k < 0) mirror(g);
  return g;
}
/** Four corners made into a patch with two sides. */
function sheet4(a, b, c, d, color) {
  const u = [0, 1, 2].map((i) => c[i] - a[i]);
  const v = [0, 1, 2].map((i) => d[i] - b[i]);
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...n) || 1;
  n = n.map((q) => q / l);
  if (n[1] < 0) n = n.map((q) => -q);
  const g = box(0.1, 0.1, 0.1, color);
  const col = g.attributes.color;
  const Attr = col.constructor;
  const p = [];
  const q = [];
  for (const [s, o] of [[1, 0.012], [-1, -0.012]]) {
    const [A, B, C, D] = [a, b, c, d].map((r) => r.map((w, i) => w + n[i] * o));
    for (const t of [[A, B, C], [A, C, D]]) {
      const [e, f] = [t[1].map((w, i) => w - t[0][i]), t[2].map((w, i) => w - t[0][i])];
      const way = (e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2];
      p.push(...(way * s > 0 ? t : [t[0], t[2], t[1]]).flat());
      for (let i = 0; i < 3; i++) q.push(...n.map((w) => w * s));
    }
  }
  g.setAttribute('position', new Attr(new Float32Array(p), 3));
  g.setAttribute('normal', new Attr(new Float32Array(q), 3));
  g.setAttribute('color', new Attr(new Float32Array(p.length).map((_, i) => col.array[i % 3]), 3));
  return g;
}
/** The same the other way round. */
export function mirror(g) {
  const { position: p, normal: n, color: c } = g.attributes;
  for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); }
  for (let i = 0; i < p.count; i += 3) for (const a of [p, n, c]) {
    const [x, y, z] = [a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)];
    a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2));
    a.setXYZ(i + 2, x, y, z);
  }
  return g;
}

/** An egg with spots, standing up. */
const spotted = (r, color, spots) => [turned([[0, 0], [0.5, 0.06], [0.88, 0.45], [1, 0.95], [0.86, 1.6], [0.5, 2.15], [0, 2.4]].map(([a, b]) => [a * r, b * r]), color, {}, 16, { sharp: -1 }), ...Array.from({ length: 7 }, (_, i) => { const a = i * 2.4; const up = 0.5 + (i % 3) * 0.55; const q = [0.94, 0.99, 0.8][i % 3]; return ball(r * 0.2, spots, { x: sin(a) * q * r * 0.93, y: up * r + 0.1 * r, z: cos(a) * q * r * 0.93 }, 7); })];

function roost(tc) {
  const s = new Toy(3);
  s.plates(0, 0, 15, 15, (x, z) => (x === 5 && z === 10 ? T.sand : hash(x * 7 + z) < 0.5 ? T.barkLight : T.caramel), 0, 5, (x, z) => x !== 5 || z !== 5);
  const y = PLATE;
  const rock = mix('#8a7a9e', '#a392b8', '#6e5f84', '#9886ad');
  const cz = -0.18;
  const mouth = (a, c) => Math.abs(a) < 0.42 && c < 3;
  // A hill of rocks, hollow, narrower with every step.
  s.round(0, cz, 1.2, y, 2, 11, rock, { hole: mouth });
  s.round(0, cz, 1.06, y + 2 * BRICK, 2, 10, rock, { hole: (a, c) => Math.abs(a) < 0.3 && c < 1 });
  const top = s.round(0, cz, 0.92, y + 4 * BRICK, 1, 9, rock, { studs: false });
  s.add(disc(0.9, 0.04, '#6e5f84', { y: top - 0.04, z: cz }, 22));
  // Somebody else lives downstairs.
  s.add(box(0.92, 0.72, 0.05, '#140d1a', { y, z: cz + 0.8 }), ...[-1, 1].map((k) => box(0.12, 0.62, 0.2, '#6e5f84', { x: k * 0.5, y, z: cz + 1.1, rz: -k * 0.1 }, 0.04)), put(pillow(1.0, 0.16, 0.24, 0.06, '#6e5f84'), { y: y + 0.72, z: cz + 1.1, rz: 0.04 }));
  s.each(...[-0.3, -0.1, 0.12, 0.32].map((x, i) => put(spike(0.075, 0.17 + (i % 2) * 0.05, T.bone, {}, 7), { x, y: y + 0.66, z: cz + 1.16, rx: PI })), ...[-0.22, 0.24].map((x) => spike(0.07, 0.15, T.bone, { x, y, z: cz + 1.14 }, 7)));
  s.move('glowEyes', [0, 0, 0], ...[-0.13, 0.13].map((x) => put(disc(0.065, 0.02, '#ffe14a', {}, 12), { x, y: y + 0.36, z: cz + 0.88, rx: PI / 2 - 0.3 })));
  s.add(...[-0.13, 0.13].map((x) => slab(0.022, 0.09, 0.02, T.black, { x: x + 0.01, y: y + 0.365, z: cz + 0.9 }, 0.004)));
  // Boulders and a bone or two.
  for (const [x, z, r] of [[-1.24, 0.95, 0.2], [1.26, 0.9, 0.17], [-1.32, 0.62, 0.13], [1.3, -1.25, 0.18], [-1.28, -1.2, 0.2]]) s.add(ball(r, r > 0.17 ? '#9886ad' : '#6e5f84', { x, y: y + r * 0.45, z, sy: 0.8 }, 8), r > 0.17 && knob('#9886ad', x, y + r * 1.2, z));
  s.add(biscuit(0.4, { x: -0.72, y: y + 0.05, z: 1.24, rx: -PI / 2, rz: 0.5 }), biscuit(0.3, { x: 0.86, y: y + 0.05, z: 1.22, rx: -PI / 2, rz: -0.7 }));
  // The nest: pencils, toothpicks and whatever else was not nailed down.
  const nz = cz + 0.16;
  s.add(hoop(0.62, 0.15, T.caramel, { y: top + 0.08, z: nz, sy: 0.8 }, 20, 8));
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TURN + hash(i) * 0.2;
    const t = { rz: PI / 2 - 0.25 + hash(i * 3) * 0.5 };
    const g = i % 4 === 1 ? pencil(0.5, 0.045, CRAYONS[i % 7], {}) : rod(0.032, 0.56, [T.pick, T.barkLight, T.biscuit][i % 3], t, 6);
    s.add(put(g, { y: top + 0.12 + hash(i * 7) * 0.14, z: 0.64 }).rotateY(a).translate(0, 0, nz));
  }
  s.add(put(spotted(0.2, tc.main, T.white), { x: -0.3, y: top + 0.06, z: nz + 0.12, rz: 0.2 }), put(spotted(0.18, T.cream, tc.main), { x: 0.02, y: top + 0.06, z: nz + 0.3, rx: 0.2 }));
  // One is out already, or nearly.
  s.add(put([turned([[0, 0], [0.12, 0.02], [0.2, 0.14], [0.2, 0.2]], tc.main, {}, 12, { sharp: -1 }), ...Array.from({ length: 8 }, (_, i) => put(spike(0.075, 0.09, tc.main, { sz: 0.2 }, 4), { y: 0.19, z: 0.19 }).rotateY((i / 8) * TURN))], { x: 0.32, y: top + 0.06, z: nz + 0.08 }));
  s.move('bobChick', [0.32, top + 0.22, nz + 0.08], ball(0.14, DRAGON, { y: 0.1 }, 12), put(eyes(0.055, 0.12), { y: 0.15, z: 0.1, rx: -0.4 }), pillow(0.13, 0.08, 0.1, 0.035, DRAGON, { y: 0.07, z: 0.13 }), turned([[0.13, 0], [0.11, 0.07], [0, 0.1]], tc.main, { y: 0.17, z: -0.02, rx: -0.2 }, 9, { sharp: 0 }));
  // Mother sits behind and is the roof.
  const back = cz - 0.72;
  s.add(ball(0.5, DRAGON, { y: top + 0.28, z: back + 0.02, sy: 1.1, sz: 0.8 }, 16), ball(0.38, BELLY, { y: top + 0.24, z: back + 0.2, sy: 1.15, sz: 0.7 }, 14));
  s.add(pipe([[0.2, top + 0.1, back - 0.2], [0.75, top - 0.35, back - 0.3], [1.15, y + 0.5, back + 0.1], [1.32, y + 0.16, back + 0.8]], 0.24, 0.05, DRAGON, { segs: 10, steps: 12 }), put(spike(0.14, 0.24, tc.main, { sz: 0.35 }, 4), { x: 1.34, y: y + 0.14, z: back + 0.84, rx: PI / 2 }));
  for (const k of [-1, 1]) s.add(put(wing(k, tc), { x: k * 0.3, y: top + 0.55, z: back + 0.1 }));
  s.add(pipe([[0, top + 0.6, back - 0.02], [0, top + 0.98, back - 0.02], [0, top + 1.2, back + 0.16]], 0.24, 0.18, DRAGON, { segs: 11, steps: 6 }), ...[0.68, 0.9, 1.1].map((h, i) => put(spike(0.09, 0.18, tc.main, { sx: 0.3 }, 5), { y: top + h, z: back - 0.22 + i * 0.03, rx: -1.0 + i * 0.25 })));
  s.move('bobHead', [0, top + 1.24, back + 0.22], dragonHead(tc));
  s.pennant(-1.36, 1.3, y, 1.5, tc, 1.3);
  s.fires([0, 1.7, 0.4], [0.94, 1, 0.5], [-0.6, 1.3, 0.3]);
  return s.done(2.9);
}

/** Heavy-lidded, very pleased with herself, looking to +Z and a little down. */
function dragonHead(tc) {
  return put([
    pillow(0.52, 0.44, 0.46, 0.17, DRAGON), pillow(0.46, 0.26, 0.42, 0.11, DRAGON, { y: -0.08, z: 0.32 }), pillow(0.4, 0.1, 0.36, 0.045, BELLY, { y: -0.2, z: 0.3 }),
    ...[-1, 1].flatMap((k) => [ball(0.035, DRAGON_DARK, { x: k * 0.11, y: 0.05, z: 0.5 }, 7), put(eye(0.12, { lid: DRAGON_DARK, look: [0, -0.2] }), { x: k * 0.17, y: 0.16, z: 0.18, rx: -0.55, ry: k * 0.25 }), put(turned([[0.06, 0], [0.055, 0.1], [0, 0.3]], T.bone, {}, 8, { sharp: 0 }), { x: k * 0.17, y: 0.18, z: -0.1, rx: -0.6, rz: -k * 0.35 }), put(spike(0.03, 0.08, T.white, {}, 6), { x: k * 0.14, y: -0.14, z: 0.5, rx: PI }), put(spike(0.12, 0.26, tc.main, { sz: 0.3 }, 5), { x: k * 0.26, y: 0.04, z: -0.06, rz: -k * 1.3 })]),
    ...[0, 1, 2].map((i) => put(spike(0.07, 0.14, tc.main, { sx: 0.3 }, 5), { y: 0.2 - i * 0.02, z: 0.05 - i * 0.12, rx: -0.3 - i * 0.2 })),
  ], { rx: 0.22 });
}

// ---- the Soup Kitchen -------------------------------------------------------------------------------------

function sanctum(tc) {
  const s = new Toy(3);
  s.plates(0, 0, 15, 15, (x, z) => (hash(x * 5 + z * 3) < 0.45 ? '#7f9a45' : T.barkLight), 0, 5, (x, z) => !(x === 5 && z === 5));
  const y = PLATE;
  // The witch lives under her hat.
  const [hx, hz] = [-0.72, -0.68];
  s.round(hx, hz, 0.6, y, 4, 7, mix(T.bark, T.lilacDark, T.barkLight, T.barkDark), { studs: false, hole: (a, c) => Math.abs(a - 0.45) < 0.4 && c < 3 });
  s.add(put([box(0.46, 0.7, 0.05, T.barkDark, { z: 0.5 }), box(0.34, 0.6, 0.06, T.caramel, { z: 0.54, x: -0.03, ry: 0.1 }, 0.02)], { x: hx, y, z: hz, ry: 0.45 }), put([rod(0.13, 0.06, T.barkDark, { rx: PI / 2 }, 14), rod(0.095, 0.07, '#c9f77a', { rx: PI / 2 }, 12)], { x: hx - 0.3, y: y + 0.6, z: hz + 0.5, ry: -0.5 }));
  const eaves = y + 4 * BRICK;
  s.add(put(turned([[0.98, 0], [1.0, 0.03], [0.96, 0.06], [0.6, 0.1]], tc.main, {}, 26, { sharp: 0.4 }), { x: hx, y: eaves - 0.03, z: hz, rz: 0.06 }));
  // The hat bends as it goes up.
  const bends = [[0, 0, 0], [0.0, 0.3, 0], [0.06, 0.6, 0.02], [0.2, 0.86, 0.06], [0.44, 0.98, 0.12]];
  const radii = [0.64, 0.5, 0.36, 0.22, 0.06];
  for (let i = 0; i < 4; i++) {
    const [p, q] = [bends[i], bends[i + 1]];
    s.add(put(pipe([p, p.map((v, j) => (v + q[j]) / 2), q], radii[i], radii[i + 1], i % 2 ? tc.dark : tc.main, { segs: 18, steps: 2 }), { x: hx, y: eaves + 0.04, z: hz }));
  }
  s.add(ball(0.09, T.yellow, { x: hx + 0.48, y: eaves + 0.98, z: hz + 0.13 }, 10), turned([[0.655, 0.02], [0.6, 0.14]], T.black, { x: hx, y: eaves + 0.04, z: hz }, 22), put([slab(0.24, 0.2, 0.04, T.gold), slab(0.14, 0.1, 0.05, T.black)], { x: hx, y: eaves + 0.13, z: hz + 0.64, rx: -0.4 }));
  // The pot of the day, and of every other day.
  const [px, pz, R] = [0.42, 0.38, 0.86];
  for (let i = 0; i < 7; i++) s.add(put(pencil(0.7, 0.07, CRAYONS[i], {}, { flat: i % 2 }), { x: 0.42, y: 0.09, z: 0 }).rotateY((i / 7) * TURN + 0.3).translate(px, y, pz));
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TURN; s.add(put([spike(0.12, 0.34, T.hot, {}, 7), spike(0.075, 0.22, T.yellow, { x: 0.05, z: 0.05 }, 6)], { x: px + sin(a) * 0.72, y: y + 0.05, z: pz + cos(a) * 0.72, rx: cos(a) * 0.35, rz: -sin(a) * 0.35 })); }
  for (const a of [0.5, 2.6, 4.7]) s.add(put(spike(0.1, 0.3, T.ironDark, {}, 8), { x: px + sin(a) * 0.5, y: y + 0.32, z: pz + cos(a) * 0.5, rx: PI - cos(a) * 0.3, rz: sin(a) * 0.3 }));
  const foot = y + 0.2;
  const wall = [[0.42, 0], [0.7, 0.08], [0.92, 0.3], [1.0, 0.56], [0.95, 0.82], [0.9, 0.9]].map(([a, b]) => [a * R, b * 0.9]);
  s.add(turned(wall.slice(0, 3), T.iron, { x: px, y: foot, z: pz }, 30, { sharp: 0 }), turned(wall.slice(2, 4), T.iron, { x: px, y: foot, z: pz }, 30, { sharp: 0 }), turned(wall.slice(3), T.iron, { x: px, y: foot, z: pz }, 30, { sharp: 0 }));
  const rim = foot + 0.84;
  s.add(hoop(R * 0.93, 0.06, T.steelDark, { x: px, y: rim, z: pz }, 30, 8));
  for (const k of [-1, 1]) s.add(put(hoop(0.14, 0.032, T.steel, {}, 16, 6), { x: px + k * R * 1.03, y: rim - 0.2, z: pz, rz: PI / 2 - k * 0.3 }));
  s.add(put(eyes(0.15, 0.36, {}, { look: [0.06, 0.14] }), { x: px, y: foot + 0.6, z: pz + R * 0.96, rx: -0.22 }), pipe([[px - 0.22, foot + 0.36, pz + R * 0.93], [px, foot + 0.26, pz + R * 0.92], [px + 0.24, foot + 0.38, pz + R * 0.92]], 0.025, 0.025, T.black, { segs: 6 }));
  // Soup: glowing, with everything in it.
  s.move('glowSoup', [0, 0, 0], disc(R * 0.88, 0.02, T.slime, { x: px, y: rim - 0.05, z: pz }, 28), ...[[0.3, 0.32, 0.16], [-0.4, 0.2, 0.13], [0.05, -0.42, 0.18], [-0.24, -0.3, 0.1]].map(([x, z, r]) => disc(r, 0.012, T.slimePale, { x: px + x, y: rim - 0.034, z: pz + z }, 14)));
  const float = rim - 0.03;
  s.add(put([turned([[0, 0], [0.07, 0.04], [0.085, 0.12], [0.02, 0.4], [0, 0.41]], T.orange, {}, 9, { sharp: 0 }), ...[-1, 0, 1].map((k) => slab(0.03, 0.18, 0.02, T.leaf, { y: -0.08, x: k * 0.03, rz: -k * 0.4 }, 0.006))], { x: px + 0.42, y: float + 0.02, z: pz + 0.02, rx: 1.45, ry: 0.5, order: 'YXZ' }));
  s.add(put([rod(0.085, 0.24, T.yellow, { y: 0.16 }, 11), pillow(0.17, 0.13, 0.32, 0.055, T.yellow, { y: 0.04, z: 0.08 }), rod(0.09, 0.03, tc.main, { y: 0.27 }, 11)], { x: px - 0.38, y: float - 0.02, z: pz - 0.08, rx: 0.3, ry: 0.8 }));
  s.add(put(biscuit(0.3, {}, T.bone), { x: px + 0.1, y: float + 0.03, z: pz + 0.5, rx: -PI / 2, rz: 0.3 }), put(eyes(0.06, 0.16), { x: px - 0.22, y: float + 0.03, z: pz + 0.46, rx: -1.1 }));
  s.move('spinySpoon', [px, float, pz], put(spoon(1.35, T.plank, {}), { rx: PI }).translate(0, 1.12, 0).rotateX(0.0).rotateZ(-0.42).translate(0.26, 0.0, 0));
  s.move('bobSoupA', [px - 0.1, float - 0.02, pz + 0.18], ball(0.12, T.slimePale, {}, 12, true), ball(0.028, T.white, { x: -0.05, y: 0.09, z: 0.05 }, 6));
  s.move('bobSoupB', [px + 0.22, float - 0.03, pz - 0.3], ball(0.095, T.slimePale, {}, 11, true));
  s.puffs(px, rim + 0.2, pz);
  s.places.brews.push([px, rim + 0.05, pz], [px - 0.3, rim + 0.05, pz + 0.3], [px + 0.35, rim + 0.05, pz - 0.2]);
  // The menu never changes.
  s.add(...[0.38, 1.3].map((x) => pick(1.55, { x, y, z: -1.2 }, 0.045)));
  const board = (g) => put(g, { x: 0.84, y: y + 1.2, z: -1.14, rx: -0.42, rz: 0.05 });
  s.add(board(slab(1.24, 0.56, 0.06, T.barkDark, {}, 0.02)));
  s.add(board(word('SOUP', 0.074, T.lime, 0.05).translate(0, 0, 0.045)));
  // Pepper, jars, carrots to come.
  s.add(put([turned([[0.13, 0], [0.15, 0.05], [0.12, 0.34], [0.13, 0.36]], '#bfe3ef', {}, 14), turned([[0.135, 0.36], [0.135, 0.44], [0.07, 0.5], [0, 0.51]], T.steel, {}, 14, { sharp: 0.2 }), ...[0, 1, 2, 3].map((i) => ball(0.014, T.black, { x: sin(i * 1.57) * 0.05, y: 0.505, z: cos(i * 1.57) * 0.05 }, 5))], { x: 1.24, y, z: -0.72 }));
  for (const [i, [x, z]] of [[-1.26, 0.38], [-1.0, 0.62], [-1.3, 0.72]].entries()) s.add(put([turned([[0.13, 0], [0.14, 0.03], [0.14, 0.24], [0.1, 0.3]], [T.lilac, T.slime, T.orange][i], {}, 13, { sharp: 0.3 }), disc(0.115, 0.07, T.gold, { y: 0.29 }, 13)], { x, y, z }));
  for (let i = 0; i < 3; i++) s.add(put(turned([[0, 0], [0.06, 0.03], [0.075, 0.1], [0.02, 0.36], [0, 0.37]], T.orange, {}, 8, { sharp: 0 }), { x: -1.0 + i * 0.16, y: y + 0.07, z: 1.24 + (i % 2) * 0.05, rx: 1.5, ry: 0.4 + i * 0.5, order: 'YXZ' }));
  s.pennant(-1.34, 1.32, y, 1.3, tc, 1.2, fork(1.35));
  s.fires([-0.6, 1.4, -0.4], [0.65, 1.1, 0.5], [0.05, 1.0, -0.42], [-0.5, 1.8, -0.8]);
  return s.done(2.4);
}

// ---- the Bubble Pump --------------------------------------------------------------------------------------------

const FOAM = '#eefaff';
/** A cluster of bubbles, as solid as plastic. */
const foam = (list, t = {}) => put(list.map(([x, y, z, r], i) => ball(r, i % 3 ? FOAM : '#cfeefc', { x, y, z }, r > 0.1 ? 12 : 8)), t);

function oilplatform(tc) {
  const s = new Toy(3);
  // It floats on a swimming ring, whatever the piles say.
  for (let i = 0; i < 12; i++) {
    const g = turned(Array.from({ length: 9 }, (_, j) => { const a = -PI / 2 + (j / 8) * PI * 1.0; return [1.12 + cos(a) * 0.3, sin(a) * 0.24]; }).concat(Array.from({ length: 5 }, (_, j) => { const a = PI / 2 + ((j + 1) / 5) * PI * 0.6; return [1.12 + cos(a) * 0.3, sin(a) * 0.24]; })), i % 2 ? T.white : tc.main, { y: 0.06 }, 3, { from: (i / 12) * TURN, arc: TURN / 12, sharp: -1 });
    s.add(g);
  }
  for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) s.add(rod(0.09, 0.6, T.barkDark, { x, y: -0.12, z }, 9));
  const deck = 0.17;
  for (let i = 0; i < 11; i++) {
    const z = -0.95 + i * 0.19;
    const L = 2 * Math.sqrt(1.08 ** 2 - z * z);
    s.add(box(L, 0.08, 0.178, [T.plank, T.caramel, T.pick][Math.floor(hash(i * 13) * 3)], { x: (hash(i) - 0.5) * 0.06, y: deck, z }, 0.02));
  }
  const y = deck + 0.08;
  // The pump is a plunger; the drain it sits on goes a long way down.
  const [px, pz] = [-0.28, -0.12];
  s.add(turned([[0.56, 0], [0.56, 0.07], [0.5, 0.09], [0.42, 0.05], [0.42, 0]], T.steel, { x: px, y, z: pz }, 26, { sharp: 0.4 }), disc(0.42, 0.03, T.ironDark, { x: px, y, z: pz }, 20));
  s.add(...[0.3, 0.3 + PI].map((a) => put([rod(0.045, 1.5, T.barkLight, { y: 0.75, z: 0.62 }, 8)], {}).rotateY(a + PI / 2).translate(px, y, pz)));
  const beam = y + 1.42;
  s.add(put([slab(0.13, 0.12, 1.42, T.bark, {}, 0.02), hoop(0.11, 0.035, T.steel, {}, 12, 6)], { x: px, y: beam, z: pz, ry: 0.3 + PI / 2 }));
  s.places.stroke = 0;
  s.move('bobPump', [px, y + 0.2, pz], turned([[0.4, -0.12], [0.44, -0.1], [0.45, -0.02], [0.4, 0.14], [0.26, 0.3], [0.13, 0.36], [0.11, 0.46], [0, 0.47]], tc.main, {}, 26, { sharp: 0 }), rod(0.06, 1.35, T.plank, { y: 1.05 }, 10), ball(0.095, T.yellow, { y: 1.74 }, 12), hoop(0.115, 0.02, tc.light, { y: 0.45 }, 14, 5));
  // A bendy straw into the jar.
  const straw = [[px + 0.3, y + 0.05, pz - 0.38], [px + 0.42, y + 0.9, pz - 0.5], [px + 0.58, y + 1.22, pz - 0.5], [0.62, y + 1.12, -0.52], [0.64, y + 0.8, -0.5]];
  s.add(pipe(straw, 0.05, 0.05, T.white, { segs: 9, steps: 16 }), ...[0.12, 0.26, 0.4].map((k) => hoop(0.05, 0.018, T.pinkDark, { x: straw[0][0] + 0.12 * k, y: y + 0.05 + 0.85 * k * 2, z: straw[0][2] - 0.12 * k }, 9, 4)));
  const [jx, jz] = [0.66, -0.46];
  s.add(disc(0.38, 0.06, T.steelDark, { x: jx, y, z: jz }, 22), foam([[0, 0.12, 0, 0.17], [0.16, 0.14, 0.1, 0.13], [-0.16, 0.13, 0.08, 0.14], [0.04, 0.13, -0.17, 0.13], [0.1, 0.32, 0.02, 0.14], [-0.1, 0.32, -0.04, 0.13], [0.0, 0.46, 0.05, 0.11], [0.02, 0.34, 0.17, 0.09]], { x: jx, y: y + 0.05, z: jz }));
  s.move('glassJar', [0, 0, 0], turned([[0.34, 0.06], [0.35, 0.1], [0.35, 0.56], [0.3, 0.68], [0.22, 0.72], [0.22, 0.8]], '#cfeefc', { x: jx, y, z: jz }, 22, { sharp: 0.2 }));
  s.add(turned([[0.24, 0.76], [0.25, 0.78], [0.25, 0.86], [0.22, 0.88], [0, 0.88]], T.gold, { x: jx, y, z: jz }, 18, { sharp: 0.5 }));
  // A wand dipped in it, bottles to fill, somebody on duty.
  s.add(put([rod(0.028, 0.8, T.lime, { y: 0.4 }, 7), hoop(0.2, 0.032, T.lime, { y: 0.98, rx: PI / 2 }, 18, 6)], { x: 0.86, y, z: 0.4, rz: -0.18, rx: -0.2 }));
  s.move('glassFilm', [0, 0, 0], put(rod(0.185, 0.012, '#e6d5ff', { y: 0.98, rx: PI / 2 }, 16), { x: 0.86, y, z: 0.4, rz: -0.18, rx: -0.2 }));
  for (const [i, [x, z]] of [[0.44, 0.62], [0.2, 0.8], [0.52, 0.86]].entries()) s.add(put([turned([[0.1, 0], [0.115, 0.03], [0.115, 0.22], [0.05, 0.31], [0.05, 0.35]], [T.sky, T.pink, T.sky][i], {}, 12, { sharp: 0.3 }), disc(0.06, 0.07, T.yellow, { y: 0.34 }, 10)], { x, y, z }));
  s.add(duckling({ x: -0.72, y, z: 0.62, ry: 0.5, k: 1.5 }));
  s.add(foam([[0, 0.06, 0, 0.1], [0.13, 0.04, 0.04, 0.08], [-0.11, 0.04, 0.06, 0.07], [0.03, 0.03, 0.13, 0.06]], { x: -0.22, y, z: 0.86 }));
  s.add(foam([[0, 0, 0, 0.16], [0.2, -0.03, 0.08, 0.12], [-0.16, -0.04, 0.1, 0.11], [0.05, -0.05, 0.2, 0.09]], { x: 1.12, y: 0.06, z: 1.02 }), foam([[0, 0, 0, 0.13], [0.15, -0.03, -0.08, 0.1], [-0.14, -0.04, -0.06, 0.09]], { x: -1.2, y: 0.06, z: -0.98 }));
  s.pennant(-0.86, -0.66, y, 1.55, tc, 1.4);
  s.fires([0.7, 1.0, -0.4], [-0.2, 1.2, 0], [-0.7, 0.6, 0.5]);
  return s.done(2.3);
}

export const yards = { shipyard, foundry, roost, sanctum, oilplatform };
