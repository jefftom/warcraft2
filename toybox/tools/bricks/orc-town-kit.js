// What the orcs build with: black stone, dark timber, iron and bones. For orc-town.js and orc-yard.js.

import { slope } from './kit.js';
import { BRICK, PITCH, PLATE, T, TURN, ball, box, brick, chain, disc, glowing, hash, hoop, horn, knob, mark, merge, mix, pillow, pipe, put, rod, skin, slab, spike, turned, wedge } from './toy-kit.js';

const { sin, cos, PI, hypot, round, abs, max, min } = Math;

export const O = {
  black: '#3d3a3c', coal: '#524e50', stone: '#74706f', stoneLight: '#948f8c', timber: '#75482a', timberDark: '#563524', timberRed: '#925330', tan: '#b88149', cut: '#e0b67a',
  bone: '#f1e3bd', boneDark: '#d3bb86', iron: '#646a75', ironDark: '#454954', earth: '#80603f', earthDark: '#6b4f35', sand: '#b89566', rope: '#cfae74', straw: '#dcb95e',
  moss: '#7d9478', darkTan: '#a08d64', char: '#3b302b', soot: '#322f30', rust: '#6b3224', hide: '#7a5c43',
  lava: '#ff5208', ember: '#ffb127', flame: '#ff7d12', skin: '#6f9a3a',
};
/** Walls: stone with a few odd ones in it, and timber. */
export const masonry = mix(O.coal, O.black, O.stone, O.black, O.moss, O.darkTan, O.timberDark, O.stone);
export const timbers = mix(O.timber, O.timberDark, O.timberRed, O.timberDark, O.darkTan, O.moss);

/** The ground a building stands on; `path(x, z)` tells which studs are trodden sand, `bare(x, z)` what is built over. */
export function yard(s, path = () => false, bare = () => false) {
  s.rough = 0.22;
  s.plates(0, 0, s.N, s.N, (x, z) => (path(x, z) ? O.sand : hash(x * 7 + z * 3) < 0.4 ? O.earthDark : O.earth), 0, 5, (x, z) => !bare(x, z));
  // Trodden earth, stones and moss: plates on plates.
  for (let z = 0; z < s.N; z++) for (let x = 0; x < s.N; x++) {
    const q = hash(x * 67 + z * 131 + s.N);
    if (q > 0.13 || path(x, z) || bare(x - (x % 5), z - (z % 5))) continue;
    const [w, d] = [q < 0.05 && x < s.N - 1 ? 2 : 1, q > 0.02 && q < 0.08 && z < s.N - 1 ? 2 : 1];
    s.block(x, z, w, d, 1, [O.moss, O.earth, O.darkTan, O.stone, O.earthDark, O.moss][Math.floor(hash(x * 3 + z * 11) * 6)], PLATE);
  }
  return PLATE;
}

/** Flames `k` high on (0, 0, 0). */
export const flames = (k = 1) => glowing(spike(0.1, 0.34, O.flame, {}, 7), spike(0.065, 0.25, O.flame, { x: 0.08, z: 0.03, rz: -0.18 }, 6), spike(0.06, 0.22, O.flame, { x: -0.07, z: 0.05, rz: 0.2 }, 6), spike(0.055, 0.2, '#ffd84a', { z: 0.075, rx: 0.12 }, 6)).scale(k, k, k);
/** An iron bowl of fire on legs `h` high. */
export function brazier(s, x, z, y, h = 0.42, k = 1) {
  const legs = [0, 1, 2].map((i) => put(rod(0.02 * k, h * 1.05, O.ironDark, {}, 5), { y: h / 2, z: 0.1 * k, rx: 0.2 }).rotateY((i / 3) * TURN + 0.5));
  s.add(put([...legs, turned([[0.07, 0], [0.15, 0.08], [0.17, 0.16], [0.14, 0.16], [0.1, 0.1], [0, 0.1]].map(([a, b]) => [a * k, h + b * k]), O.iron, {}, 10)], { x, y, z }));
  s.add(flames(k).translate(x, y + h + 0.1 * k, z));
  s.places.torches.push([x, y + h + 0.3 * k, z]);
  return s;
}

/** A sharpened trunk standing on (0, 0, 0). */
export const stake = (h, r, color = O.timber, { band = false, tip = O.cut } = {}) => merge(rod(r, h - r * 2.2, color, { y: (h - r * 2.2) / 2 }, 8), turned([[r, 0], [0.012, r * 2.2], [0, r * 2.2]], tip, { y: h - r * 2.2 }, 8), band && turned([[r * 1.12, h * 0.55], [r * 1.12, h * 0.55 + 0.05]], O.iron, {}, 8));
/** Trunks side by side from (x0, z0) to (x1, z1), every one a piece. */
export function palisade(s, [x0, z0], [x1, z1], y, h, r = 0.085) {
  const n = Math.max(1, round(hypot(x1 - x0, z1 - z0) / (r * 2.05)));
  for (let i = 0; i <= n; i++) {
    const [x, z] = [x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n];
    const q = hash(round(x * 53 + z * 31));
    s.add(put(stake(h * (0.84 + q * 0.3), r, [O.timber, O.timberDark, O.timberRed][i % 3], { band: i % 4 === 1 }), { x, y, z, ry: q * 3 }));
  }
  return s;
}

/** The skull of something that nobody has met alive, `k` wide without its horns, looking to +Z from (0, 0, 0). */
export function skull(k = 1, { horns = true, eyes = null, jaw = true } = {}) {
  const geos = [
    pillow(0.8, 0.56, 0.6, 0.2, O.bone, { y: 0.12, z: -0.05 }), pillow(0.84, 0.14, 0.3, 0.06, O.bone, { y: 0.16, z: 0.2, rx: 0.25 }), pillow(0.46, 0.44, 0.36, 0.1, O.bone, { y: -0.16, z: 0.2, rx: -0.12 }),
    ...[-1, 1].flatMap((i) => [put(disc(0.135, 0.03, '#120d10', {}, 9), { x: i * 0.23, y: 0.0, z: 0.23, rx: PI / 2 - 0.1, ry: i * 0.3 }), slab(0.05, 0.12, 0.03, '#120d10', { x: i * 0.06, y: -0.1, z: 0.385, rz: i * 0.3, rx: -0.12 }, 0), pillow(0.2, 0.18, 0.3, 0.07, O.boneDark, { x: i * 0.3, y: -0.14, z: 0.08 })]),
    eyes && glowing(...[-1, 1].map((i) => ball(0.06, eyes, { x: i * 0.22, y: 0.0, z: 0.25 }, 8))),
    ...[-0.18, -0.06, 0.06, 0.18].map((x) => spike(0.042, 0.13, O.boneDark, { x, y: -0.35, z: 0.3, rx: PI }, 5)),
    ...(jaw ? [-1, 1].map((i) => put(horn(0.42, 0.065, i * 0.12, O.bone, { segs: 7, steps: 5 }), { x: i * 0.27, y: -0.36, z: 0.26, rx: 0.35 })) : []),
    ...(horns ? [-1, 1].map((i) => put(pipe([[0, 0, 0], [i * 0.3, 0.06, 0], [i * 0.54, 0.3, 0.06], [i * 0.5, 0.66, 0.14]], 0.11, 0.014, O.boneDark, { segs: 8, steps: 8 }), { x: i * 0.34, y: 0.24, z: -0.06 })) : []),
  ];
  return merge(geos).scale(k, k, k);
}

const SIGN = ['#.......#', '##.....##', '.#######.', '..#####..', '..#.#.#..', '..#.#.#..', '..#####..', '...###...', '...#.#...'];
/** A banner that hangs from (0, 0, 0) down a wall looking to +Z, with the tribe's sign. */
export function banner(w, h, tc, sign = true) {
  const net = Array.from({ length: 6 }, (_, i) => Array.from({ length: 5 }, (_, j) => {
    const [u, v] = [i / 5, j / 4 - 0.5];
    return [v * w * (1 - u * 0.06), -u * h - (i === 5 ? (abs(v) === 0.25 ? w * 0.3 : 0) : 0), 0.03 + sin(u * 5 + v) * 0.008 + u * 0.03];
  }));
  return merge(put(rod(0.028, w * 1.24, O.timberDark, { rz: PI / 2 }, 6), { z: 0.02 }), ...[-1, 1].map((k) => ball(0.04, O.bone, { x: k * w * 0.64, z: 0.02 }, 6)), skin(net, tc.main, 0.02), slab(w * 0.98, h * 0.07, 0.03, tc.dark, { y: -h * 0.06, z: 0.036 }, 0), sign && put(mark(SIGN, w * 0.085, O.bone, 0.02), { y: -h * 0.48, z: 0.068, rx: -0.03 }));
}
/** A war flag on a pole that ends in a spike: a big one that flies to the side. */
export function flag(s, x, z, y, h, tc, k = 1) {
  const net = Array.from({ length: 7 }, (_, i) => [0, 1, 2].map((j) => { const u = i / 6; return [0.03 + u * 0.62 * k * (j === 1 && i === 6 ? 0.8 : 1), (j / 2) * 0.36 * k * (1 - u * 0.12) + u * 0.02, sin(u * 5) * 0.045 * k]; }));
  return s.add(put([rod(0.026, h, O.timberDark, { y: h / 2 }, 6), spike(0.045, 0.16, O.bone, { y: h }, 6), put(skin(net, tc.main, 0.02), { y: h - 0.42 * k }), put(mark(SIGN, 0.028 * k, O.bone, 0.045), { x: 0.24 * k, y: h - 0.22 * k, z: 0.035 * k, ry: -0.1 })], { x, y, z }));
}

const ROOF = [O.char, O.soot, O.timberDark, O.char, O.rust, O.soot, O.hide, O.char];
/** Charred planks, hides and rust; one row (or a few, `band`) in the team's color. */
export const shingles = (tc, band = [1]) => (k, i, side = 0) => {
  const q = hash(k * 31 + i * 7 + side * 13);
  if (band.includes(k)) return q < 0.14 ? tc.dark : tc.main;
  return ROOF[Math.floor(q * ROOF.length)];
};
/** A cloth in the team's color that lies over a roof along `line` (points [x, y, z]), `w` wide across `way`, with torn ends. */
export function drape(line, w, tc, way = [1, 0, 0]) {
  const n = line.length;
  const net = line.map((p, i) => Array.from({ length: 5 }, (_, j) => {
    const v = j / 4 - 0.5;
    const end = i === n - 1 ? 1 : 0;
    const q = line[max(0, i - end)];
    const pull = end * (j % 2 ? 0.45 : 0);
    return p.map((c, e) => c + (q[e] - c) * pull + way[e] * v * w + (e === 1 ? sin(i * 1.7 + j) * 0.006 : 0));
  }));
  return skin(net, tc.main, 0.03);
}
/** The tribe's sign, lying on a slope that rises `tilt` toward the back. */
export const signOn = (q, x, y, z, tilt, color = O.bone) => put(mark(SIGN, q, color, 0.02), { x, y, z, rx: -(PI / 2 - tilt) });
/**
 * A roof of old planks that falls to the front: from z0 at the back, `h` over its lower edge, to z1 at (y),
 * `w` wide about cx, with iron straps held by spikes, and a cloth with the sign over its middle.
 */
export function leanTo(s, cx, w, z0, z1, y, h, rows, tc, { straps = 3, cloth = 0.7 } = {}) {
  const D = z1 - z0;
  const n = round(w / 0.3);
  s.add(slab(w - 0.06, 0.03, hypot(D, h) - 0.05, O.timberDark, { x: cx, y: y + h / 2 - 0.015, z: (z0 + z1) / 2, rx: Math.atan2(h, D) }));
  for (let k = 0; k < rows; k++) for (let i = 0; i < n; i++) {
    const luck = hash(k * 37 + i * 11 + n);
    if (k > 0 && luck < 0.07) continue;
    const [a, b] = [k / rows - (luck - 0.35) * 0.07, (k + 1) / rows];
    const lift = 0.045 + 0.03 * hash(i * 5 + k);
    s.add(wedge([[b * D + 0.03, b * h - 0.01], [b * D + 0.03, b * h + 0.03 + lift * 0.4], [a * D, a * h + lift], [a * D, a * h]], w / n - 0.008, shingles(tc, cloth ? [] : [1])(k, i)).rotateY(PI / 2).translate(cx + (i - (n - 1) / 2) * (w / n), y, z1));
  }
  const tilt = Math.atan2(h, D);
  const on = (q, up = 0) => [cx, y + h * (1 - q) + up, z0 + D * q];
  if (cloth) s.add(drape([0.02, 0.2, 0.4, 0.6, 0.8, 1.0, 1.1].map((q) => { const p = on(min(q, 1.02), 0.1); return q > 1.02 ? [p[0], p[1] - 0.12, p[2] + 0.06] : p; }), cloth, tc), signOn(cloth * 0.092, cx, on(0.5)[1] + 0.125, on(0.5)[2] + 0.01, tilt));
  for (let i = 0; i < straps; i++) {
    const x = cx + (straps > 1 ? (i / (straps - 1) - 0.5) * (w - 0.3) : 0);
    if (cloth && abs(x - cx) < cloth / 2 + 0.05) continue;
    s.add(slab(0.09, 0.035, hypot(D, h) * 0.98, O.iron, { x, y: y + h / 2 + 0.085, z: (z0 + z1) / 2, rx: tilt }), ...[0.14, 0.5, 0.86].map((q) => put(spike(0.045, 0.15, O.iron, {}, 4), { x, y: y + h * (1 - q) + 0.08, z: z0 + D * q, rx: tilt })));
  }
  return y + h;
}

/** Battlements that end in spikes, on studs x0..x1, z0..z1; big bones at the corners. */
export function crownOf(s, x0, z0, x1, z1, y, { color = O.black, bones = 0.5, tooth = 2 } = {}) {
  const run = (a, b, lay) => { for (let i = a + 1; i < b; i++) if ((i - a) % tooth === 0) lay(i); };
  const merlon = (x, z) => {
    const q = hash(x * 13 + z * 29 + round(y * 50));
    const high = q < 0.25 ? 1 : q < 0.6 ? 2 : 3;
    s.add(brick(1, 1, high, [color, O.stone, O.coal, O.moss, O.darkTan][Math.floor(hash(q * 777) * 5)], s.at(x), y, s.at(z), { studs: q < 0.4 }), q >= 0.4 && spike(0.07, 0.2, O.iron, { x: s.at(x), y: y + high * PLATE, z: s.at(z) }, 4));
  };
  for (const z of [z0, z1]) run(x0, x1, (x) => merlon(x, z));
  for (const x of [x0, x1]) run(z0, z1, (z) => merlon(x, z));
  for (const [x, z, i, j] of [[x0, z0, -1, -1], [x1, z0, 1, -1], [x0, z1, -1, 1], [x1, z1, 1, 1]]) {
    s.add(brick(1, 1, 3, color, s.at(x), y, s.at(z), { studs: false }), bones && put(horn(bones, 0.075, -0.16 * bones * 2, O.bone, { segs: 7, steps: 5 }), { x: s.at(x), y: y + BRICK, z: s.at(z), ry: Math.atan2(-j, i) }));
  }
  return s;
}

/** A floor of plates with studs over studs x0..x1, z0..z1 that hangs over by a little: the top of a tower. */
export function platform(s, x0, z0, x1, z1, y, over = 0.05) {
  const [w, d] = [(x1 - x0 + 1) * PITCH, (z1 - z0 + 1) * PITCH];
  const [cx, cz] = [s.at((x0 + x1) / 2), s.at((z0 + z1) / 2)];
  s.add(box(w + over * 2, PLATE, d + over * 2, O.timberDark, { x: cx, y, z: cz }, 0.02));
  for (let z = z0; z <= z1; z += 2) for (let x = x0; x <= x1; x += 3) s.block(x, z, Math.min(3, x1 - x + 1), Math.min(2, z1 - z + 1), 1, [O.timber, O.timberDark, O.coal, O.timberRed, O.darkTan][Math.floor(hash(x * 5 + z * 3 + round(y * 9)) * 5)], y + PLATE);
  return y + 2 * PLATE;
}

/** A foot of sloping stones all round studs x0..x1, z0..z1, outside of them; `skip(x, z)` leaves some out. */
export function batter(s, x0, z0, x1, z1, y, color = masonry, skip = () => false) {
  const lay = (n, spot, ry) => { for (let i = 0; i < n; i += 2) { const w = Math.min(2, n - i); const [x, z] = spot(i + (w - 1) / 2); if (!skip(x, z)) s.pieces.push(slope(w, 2, color(3, i * 3 + ry), s.at(x), y, s.at(z), ry, { studs: false })); } };
  lay(x1 - x0 + 1, (i) => [x0 + i, z1 + 0.5], 0);
  lay(x1 - x0 + 1, (i) => [x0 + i, z0 - 0.5], PI);
  lay(z1 - z0 + 1, (i) => [x1 + 0.5, z0 + i], PI / 2);
  lay(z1 - z0 + 1, (i) => [x0 - 0.5, z0 + i], -PI / 2);
  return s;
}

/**
 * A crag of bricks and slopes: `high(x, z)` says how many bricks high it is over a place in tiles.
 * It is laid in columns two studs wide, and each ends in a slope that falls to the lower side.
 */
export function crag(s, high, y, color, { step = 2, keep = () => true } = {}) {
  const n = Math.floor(s.N / step);
  const at = (i) => (i - (n - 1) / 2) * step * PITCH;
  const H = (i, j) => (i < 0 || j < 0 || i >= n || j >= n ? 0 : Math.max(0, round(high(at(i), at(j)))));
  const rows = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let c = 0; c < H(i, j); c++) rows.push([c, i, j]);
  rows.sort((a, b) => a[0] - b[0]);
  for (const [c, i, j] of rows) {
    const h = H(i, j);
    const around = [[0, 1, 0], [1, 0, PI / 2], [0, -1, PI], [-1, 0, -PI / 2]].map(([a, b, ry]) => [H(i + a, j + b), ry]);
    // Nobody sees one that has neighbours all round and something on top.
    if (c < h - 1 && around.every(([q]) => q > c)) continue;
    if (!keep(at(i), at(j), c)) continue;
    const col = color(c, i * 5 + j * 11);
    const low = around.filter(([q]) => q <= c).sort((a, b) => a[0] - b[0]);
    if (c === h - 1 && low.length && hash(i * 17 + j * 5) < 0.86) s.pieces.push(slope(step, step, col, at(i), y + c * BRICK, at(j), low[Math.floor(hash(i + j * 9) * Math.min(2, low.length))][1], { studs: hash(i * 3 + j) < 0.5 }));
    else s.add(brick(step, step, 3, col, at(i), y + c * BRICK, at(j), { studs: c === h - 1 }));
  }
  return s;
}

/** An axe as orcs like them, standing on its handle; it looks to +Z. */
export const axe = (h, t = {}, blade = T.steel) => put([rod(h * 0.03, h, O.timberRed, { y: h / 2 }, 6), slab(h * 0.12, h * 0.2, h * 0.08, O.ironDark, { y: h * 0.82 }, 0.008), ...[-1, 1].map((k) => turned([[h * 0.12, -0.012], [h * 0.24, 0], [h * 0.12, 0.012]], blade, { rx: PI / 2, x: k * h * 0.04, y: h * 0.82 }, 8, { from: k > 0 ? PI / 2 - 0.85 : -PI / 2 - 0.85, arc: 1.7 })), spike(h * 0.03, h * 0.1, O.iron, { y: h }, 5)], t);
/** A barrel; `lid` is the color on top. */
export const barrel = (r, h, t = {}, lid = O.timberRed) => put([turned([[r * 0.84, 0], [r, h * 0.35], [r, h * 0.65], [r * 0.86, h], [r * 0.74, h], [r * 0.74, h - 0.02], [0, h - 0.02]], O.timber, {}, 10, { sharp: 0.7 }), ...[0.16, 0.76].map((q) => turned([[r * 0.955, h * q], [r * 0.99, h * (q + 0.1)]], O.iron, {}, 10)), disc(r * 0.72, 0.012, lid, { y: h - 0.02 }, 10)], t);
/** A war drum with a skin on top, on the ground. */
export const drum = (r, h, tc, t = {}) => put([turned([[r * 0.8, 0], [r, h]], tc.main, {}, 12), turned([[r * 0.83, 0.02], [r * 0.86, h * 0.14]], O.timberDark, {}, 12), turned([[r * 1.05, h * 0.86], [r * 1.05, h], [r * 0.95, h + 0.02], [0, h + 0.02]], O.bone, {}, 12, { sharp: 0.9 }), ...Array.from({ length: 6 }, (_, i) => put(rod(0.012, h * 0.8, O.rope, { rz: i % 2 ? 0.25 : -0.25 }, 4), { y: h * 0.48, z: r * 0.95 }).rotateY((i / 6) * TURN))], t);
/** A war hog that looks to +Z, about 0.6 long at k = 1. */
export function hog(t = {}, coat = '#5d4436') {
  return put([
    pillow(0.28, 0.27, 0.5, 0.11, coat, { y: 0.25 }), pillow(0.23, 0.23, 0.24, 0.08, coat, { y: 0.27, z: 0.28 }), turned([[0.075, 0], [0.07, 0.12], [0.055, 0.13], [0, 0.13]], '#c98d78', { y: 0.23, z: 0.37, rx: PI / 2 }, 9),
    ...[-1, 1].flatMap((k) => [ball(0.02, '#ffcf4a', { x: k * 0.075, y: 0.33, z: 0.39 }, 6), put(horn(0.17, 0.026, k * 0.07, O.bone, { segs: 5, steps: 4 }), { x: k * 0.075, y: 0.2, z: 0.42, rx: 0.35 }), spike(0.05, 0.12, coat, { x: k * 0.1, y: 0.35, z: 0.24, rz: -k * 0.5, sz: 0.5 }, 5), ...[-0.16, 0.16].map((z) => rod(0.045, 0.2, '#443127', { x: k * 0.09, y: 0.1, z }, 6))]),
    ...[-0.2, -0.1, 0, 0.1, 0.19].map((z, i) => spike(0.04, 0.12 + (i === 2 ? 0.03 : 0), O.black, { y: 0.35, z, rx: -0.5, sx: 0.5 }, 4)),
  ], t);
}
/** An egg with a stone's skin. */
export const dragonEgg = (r, color, t = {}) => put([turned([[0, 0], [0.5, 0.06], [0.88, 0.45], [1, 0.95], [0.86, 1.6], [0.5, 2.15], [0, 2.4]].map(([a, b]) => [a * r, b * r]), color, {}, 11, { sharp: -1 })], t);
export { knob };
