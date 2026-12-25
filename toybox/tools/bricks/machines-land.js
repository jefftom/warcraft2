// What rolls on land: three catapults and three carts that go off with a bang. Everything faces +z and stands on y = 0.
import { C, arm, boot, brick, chrome, clear, cord, cyl, fine, flag, glow, gold, head, lathe, merge, pillow, plate, put, rbox, rod, rubber, slope, small, sphere, stud, torus, wheel } from './toykit.js';
import { TAU, clamp, hide, hop, keys, mix, pop, smooth, squash, twang, wave, wobble } from './moves.js';

/** Two arms, a body and a head: small crew. `at`: where the soles stand. Bones: <name>, <name>Head, <name>L, <name>R. */
export function crew(name, [x, y, z], parent, { skin = C.skin, shirt, legs = C.blue, shoes = C.brown, belt = C.brown, hat = [], face = {}, size = 0.3, k = 1, sleeve = shirt, more = [], hands = skin } = {}) {
  const s = size;
  const on = (g) => put(g, { s: k, x, y, z });
  const [hip, neck] = [0.13, 0.36];
  const limb = (d) => arm([d * 0.13, 0.32, 0], [d * 0.21, 0.22, 0.1], 0.042, sleeve, hands);
  return {
    [name]: { at: [x, y + hip * k, z], parent, geos: on([
      ...[-1, 1].map((d) => merge([rod([d * 0.062, 0.16, 0], [d * 0.066, 0.05, 0], 0.045, 0.045, legs, 8), boot(d * 0.068, 0, 0, 0.1, shoes)])),
      merge([pillow(0.24, 0.24, 0.17, shirt, { y: 0.25 }, 4, 3), cyl(0.112, 0.118, 0.035, 12, belt, { y: 0.165, sz: 0.76 })]),
      ...more,
    ]) },
    [`${name}Head`]: { at: [x, y + neck * k, z], parent: name, geos: on([put(head(s, skin, face), { y: neck + s * 0.44, z: 0.01 }), ...put(hat, { y: neck + s * 0.44, z: 0.01 })]) },
    [`${name}L`]: { at: [x - 0.13 * k, y + 0.32 * k, z], parent: name, geos: on([limb(-1)]) },
    [`${name}R`]: { at: [x + 0.13 * k, y + 0.32 * k, z], parent: name, geos: on([limb(1)]) },
  };
}

/** A cook's hat, for a head 0.3 wide. */
const cooksHat = (band) => [merge([cyl(0.128, 0.122, 0.09, 12, band, { y: 0.16 }), pillow(0.31, 0.17, 0.31, C.white, { y: 0.27 }, 3, 3), sphere(0.07, C.white, { x: 0.09, y: 0.33 }, 8, 6), sphere(0.07, C.white, { x: -0.08, y: 0.335, z: 0.04 }, 8, 6)])];
/** A saucepan, handle and all. */
const saucepan = (color = C.silver) => [merge([chrome(cyl(0.17, 0.165, 0.15, 14, color, { y: 0.145 })), chrome(torus(0.168, 0.014, color, { y: 0.075, rx: Math.PI / 2 }, TAU, 14)), chrome(cyl(0.12, 0.12, 0.01, 12, color, { y: 0.222 })), rbox(0.045, 0.035, 0.26, C.dark, { y: 0.17, z: -0.29 })])];
const acornCap = (color = '#8a5a30') => [merge([pillow(0.36, 0.2, 0.36, color, { y: 0.13 }, 2.6, 4), cyl(0.012, 0.022, 0.1, 6, C.brown, { y: 0.26, rz: 0.25 }), ...[0, 1, 2, 3, 4, 5, 6].map((i) => fine(sphere(0.03, '#a8713f', { x: Math.sin(i * 0.9) * 0.155, y: 0.13, z: Math.cos(i * 0.9) * 0.155, sy: 0.7 }, 6, 4)))])];

/** Wheels on axles: { name: joint }, and how to turn them all. */
const axle = (name, z, r, wide, half, look, parent = 'cart') => ({
  [name]: { at: [0, r, z], parent, geos: [rod([-half, r, z], [half, r, z], 0.03, 0.03, C.darkGrey, 6), wheel(-half, r, z, r, wide, look), wheel(half, r, z, r, wide, look)] },
});

/** Spoon-a-Pult: a cook of the Castle Crew serves meatballs with a very large soup spoon. */
function spoonAPult(tc) {
  const R = 0.2;
  const look = { tire: C.black, disc: C.yellow, hub: C.white };
  const Y = 0.62; // the arm's hinge
  const spoon = (y0, y1, r) => chrome(rod([0, y0, 0], [0, y1, 0], r, r, C.silver, 8));
  const cart = [
    brick(1, 6, 2, C.lightGrey, -0.24, 0.26, 0), brick(1, 6, 2, C.lightGrey, 0.24, 0.26, 0),
    brick(3, 1, 2, C.white, 0, 0.26, 0.52), brick(3, 1, 2, C.white, 0, 0.26, -0.52, { studs: false }),
    brick(3, 2, 1, tc.main, 0, 0.2, 0.1, { studs: false }),
    brick(1, 1, 3, tc.main, -0.24, 0.42, 0.52), brick(1, 1, 3, tc.main, 0.24, 0.42, 0.52),
    // Two towers of bricks that hold the hinge, and the padded bar that the spoon bangs against.
    ...[-1, 1].flatMap((s) => [brick(1, 2, 3, C.white, s * 0.24, 0.42, 0.02, { studs: false }), brick(1, 2, 3, C.lightGrey, s * 0.24, 0.66, 0.02, { studs: false }), brick(1, 1, 2, tc.main, s * 0.24, 0.9, 0.12), put(gold(cyl(0.05, 0.05, 0.04, 10, C.yellow)), { rz: Math.PI / 2, x: s * 0.355, y: Y, z: 0 })]),
    put(rubber(cyl(0.062, 0.062, 0.36, 10, '#ff5a4a')), { rz: Math.PI / 2, y: 0.98, z: 0.14 }),
    // More meatballs on a plate in front.
    ...flag(-0.24, 1.05, 0.12, 0.42, tc.main, 0.26),
  ];
  const joints = {
    cart: { at: [0, R, 0], geos: cart },
    wheelsF: axle('w', 0.42, R, 0.1, 0.42, look).w,
    wheelsB: axle('w', -0.42, R, 0.1, 0.42, look).w,
    arm: { at: [0, Y, 0], parent: 'cart', geos: [put(chrome(cyl(0.065, 0.065, 0.3, 10, C.darkGrey)), { rz: Math.PI / 2, y: Y }), merge([rbox(0.12, 0.16, 0.12, tc.main, { y: Y + 0.03 })]), spoon(Y, Y + 0.36, 0.036)] },
    arm2: { at: [0, Y + 0.34, 0], parent: 'arm', geos: [spoon(Y + 0.32, Y + 0.62, 0.031)] },
    arm3: { at: [0, Y + 0.6, 0], parent: 'arm2', geos: [merge([spoon(Y + 0.58, Y + 0.78, 0.034),
      chrome(put(lathe([[0.001, -0.075], [0.09, -0.06], [0.16, -0.015], [0.19, 0.035], [0.172, 0.035], [0.145, -0.002], [0.08, -0.04], [0.001, -0.052]], C.silver, {}, 16), { rx: Math.PI / 2, sy: 1.22, y: Y + 0.97, z: 0.02 }))])] },
    ball: { at: [0, Y + 0.97, 0.08], parent: 'arm3', geos: [merge([pillow(0.27, 0.26, 0.27, '#9a5230', { y: Y + 0.97, z: 0.1 }, 2.4, 4), ...[[0.06, 0.09, 0.2], [-0.07, 0.03, 0.215], [0.02, -0.07, 0.21], [-0.05, 0.11, 0.14], [0.11, 0.0, 0.16]].map(([x, y, z], i) => fine(sphere(0.024, i % 2 ? '#c8763f' : '#58c04e', { x, y: Y + 0.97 + y, z }, 6, 4)))])] },
    ...crew('cook', [-0.0, 0.42, 0.5], 'cart', { shirt: tc.main, legs: C.white, hat: cooksHat(tc.main), face: { mouth: 'grin', brows: '#7a4526' }, more: [fine(rbox(0.16, 0.2, 0.02, C.white, { y: 0.24, z: 0.09 }))], k: 0.95 }),
  };
  const DOWN = -1.18;
  const pose = (b, s) => {
    const { t, k, clip } = s;
    let [a, bend, ball] = [DOWN, -0.05, 1];
    let [lean, hopY, up, look_] = [0, 0, 0.1, 0];
    if (clip === 'Attack') {
      a = t < 0.09 ? mix(DOWN + 0.35, 0.2, t / 0.09) : keys(t, [[0.09, 0.2], [1.3, 0.12], [1.5, -0.2], [1.62, -0.16], [1.85, -0.5], [1.97, -0.46], [2.2, -0.8], [2.32, -0.76], [2.55, DOWN - 0.12], [2.75, DOWN], [3.45, DOWN - 0.1], [3.6, DOWN - 0.05]]);
      bend = t < 0.09 ? -0.42 : 0.42 * twang(t - 0.09, 7.5, 0.42) + (t > 2.7 ? 0.05 * wobble(t - 2.75, 6, 0.25) : 0);
      ball = t < 2.85 ? 0 : pop((t - 2.85) / 0.25);
      if (t > 2.85) bend -= 0.1 * twang(t - 2.95, 5, 0.18);
      lean = 0.16 * wobble(t, 3.2, 0.25);
      hopY = 0.05 * Math.max(0, Math.sin(clamp(t / 0.25) * Math.PI));
      // He jumps for joy, then he cranks it down again.
      const joy = t > 0.25 && t < 1.25;
      up = joy ? 2.6 : keys(t, [[0, -0.4], [0.25, 2.6], [1.25, 2.6], [1.45, 0.6], [2.6, 0.6], [2.85, 1.9], [3.1, 0.1]]) + (t > 1.45 && t < 2.6 ? 0.55 * Math.sin((t - 1.45) * TAU * 2.6) : 0);
      b.cook.position.y += joy ? 0.16 * hop((t - 0.25) / 1, 3) : 0;
      look_ = keys(t, [[0, 0], [1.2, 0], [1.4, Math.PI], [2.9, Math.PI], [3.2, 0]]);
      squash(b.cook, joy ? 0.12 * Math.sin((t - 0.25) * TAU * 3) : 0);
    } else {
      bend += 0.03 * wave(k, clip === 'Walk' ? 4 : 3);
      up = 0.1 + 0.12 * wave(k, 2);
      if (clip === 'Idle') {
        look_ = 0.5 * keys(k, [[0, 0], [0.2, 0], [0.28, 1], [0.45, 1], [0.55, -1], [0.72, -1], [0.82, 0]]);
        squash(b.cook, 0.03 * wave(k, 4));
      } else {
        hopY = 0.022 * hop(k, 8);
        lean = 0.025 * wave(k, 4);
        up = 0.5 + 0.35 * wave(k, 4);
        b.cook.position.y += 0.04 * hop(k, 4);
        bend -= 0.1 * wave(k, 4, 0.2);
      }
    }
    b.cart.position.y += hopY;
    b.cart.rotation.x = -lean;
    b.arm.rotation.x = a;
    b.arm2.rotation.x = bend;
    b.arm3.rotation.x = bend * 1.3;
    hide(b.ball, ball);
    b.cook.rotation.y = look_;
    b.cookHead.rotation.set(-0.1 + 0.06 * wave(k, 3), 0, 0.08 * wave(k, 2));
    b.cookL.rotation.x = b.cookR.rotation.x = -up;
    b.cookL.rotation.z = -0.2 * clamp(up);
    b.cookR.rotation.z = 0.2 * clamp(up);
    const turn = s.roll / R;
    const kick = clip === 'Attack' ? -0.5 * wobble(t, 2, 0.35) : 0;
    b.wheelsF.rotation.x = b.wheelsB.rotation.x = turn + kick;
  };
  return { joints, pose, about: { height: 1.3, radius: 0.6, turn: 5, stride: TAU * R * 2, force: 1.15 } };
}

export const LAND = {
  human: { catapult: spoonAPult },
  orc: {},
  elf: {},
};
