// Pieces for boats: moulded hull courses with a pointed bow, brick-built
// sails, guns, barrels and tiny sailors. Ships point to +Z and float with the
// waterline at y = 0. The harbour buildings borrow some of these too.

import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { BRICK_COLORS as C, PITCH, cyl, merge, part, rbox, sphere, stud } from './kit.js';

export const SKIN = '#e9b48c';
export const ORC_SKIN = '#6f8f3a';
export const IRON = '#4d5154';

/** Half the width of a hull at t, from the stern (0) to the tip of the bow (1). */
function beam(t, W, { bow = 0.42, stern = 0.16, transom = 0.72 }) {
  if (t < stern) return (W / 2) * (transom + (1 - transom) * Math.sin((t / stern) * (Math.PI / 2)));
  if (t > 1 - bow) return (W / 2) * (1 - ((t - 1 + bow) / bow) ** 2.1);
  return W / 2;
}

function outline(L, W, opts, inset = 0, Type = THREE.Shape) {
  const bow = opts.bow ?? 0.42;
  const stern = opts.stern ?? 0.16;
  const ts = [0, stern * 0.4, stern, 1 - bow];
  for (let i = 1; i <= 6; i++) ts.push(1 - bow + (bow * i) / 6);
  const side = ts.map((t) => [Math.max(0.004, beam(t, W, opts) - inset), (t - 0.5) * (L - inset * 2.4)]);
  const pts = [...side.map(([x, z]) => new THREE.Vector2(x, -z)), ...side.reverse().map(([x, z]) => new THREE.Vector2(-x, -z))];
  return new Type(pts);
}

function extrude(shape, h, color, y) {
  const b = Math.min(0.01, h / 4);
  const g = new THREE.ExtrudeGeometry(shape, { depth: h - 0.004 - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 1 });
  g.translate(0, 0, b).rotateX(-Math.PI / 2);
  g.deleteAttribute('uv');
  return part(toCreasedNormals(g, 0.7), color, { y });
}

/** One moulded course of a hull, `h` tall with its base at y. */
export const course = (L, W, h, y, color, opts = {}) => extrude(outline(L, W, opts), h, color, y);

/** A bulwark: the same outline, but only a rim `t` thick. */
export function rim(L, W, h, y, color, opts = {}, t = 0.04) {
  const shape = outline(L, W, opts);
  shape.holes.push(outline(L, W, opts, t, THREE.Path));
  return extrude(shape, h, color, y);
}

/** Studs on a deck, on the usual grid, wherever they fit inside the outline. */
export function deckStuds(L, W, y, color, opts = {}, skip = () => false) {
  const out = [];
  const nx = Math.floor(W / PITCH / 2 + 0.5);
  const odd = Math.round(W / PITCH) % 2;
  for (let z = -L / 2 + PITCH * 0.6; z < L / 2 - PITCH * 0.4; z += PITCH) {
    for (let i = -nx; i <= nx; i++) {
      const x = odd ? i * PITCH : (i + 0.5) * PITCH;
      if (Math.abs(x) + 0.07 > beam(z / L + 0.5, W, opts) || skip(x, z)) continue;
      out.push(stud(color, x, y, z, 8));
    }
  }
  return out;
}

/**
 * A square sail of `colors.length` rows of curved bricks, bellied toward +Z,
 * hanging from a yard at (x, y, z) down.
 */
export function sail(w, h, colors, { x = 0, y = 0, z = 0, belly = 0.12, ry = 0, taper = 0.86, yard = C.reddishBrown } = {}) {
  const n = colors.length;
  const rh = h / n;
  const geos = colors.map((color, k) => {
    const g = new THREE.BoxGeometry(w, rh - 0.008, 0.034, 6, 1, 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const v = (k + 0.5) / n - pos.getY(i) / h; // 0 at the yard, 1 at the foot
      const u = (pos.getX(i) * 2) / w;
      const narrow = taper + (1 - taper) * v;
      pos.setZ(i, pos.getZ(i) + belly * (1 - u * u * 0.8) * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.06)));
      pos.setXYZ(i, pos.getX(i) * narrow, -h * ((k + 0.5) / n) + pos.getY(i), pos.getZ(i));
    }
    g.computeVertexNormals();
    return part(g, color);
  });
  if (yard) geos.push(cyl(0.02, 0.02, w * taper + 0.1, 8, yard, { rz: Math.PI / 2, y: 0.012 }));
  const g = merge(geos);
  g.rotateY(ry).translate(x, y, z);
  return g;
}

export const mast = (h, z, y = 0, x = 0, color = C.reddishBrown, r = 0.028) => cyl(r * 0.7, r, h, 8, color, { x, y: y + h / 2, z });

/** A ship's gun poking out sideways (side = 1 or -1). */
export const gun = (side, x, y, z, r = 0.03, len = 0.13) =>
  merge([cyl(r, r, len, 8, C.black, { x: side * (x + len / 2 - 0.02), y, z, rz: Math.PI / 2 }), cyl(r * 1.3, r * 1.3, len * 0.18, 8, C.darkGrey, { x: side * (x + len - 0.03), y, z, rz: Math.PI / 2 })]);

/** A pennant flying toward -Z from a pole at (x, y, z). */
export const pennant = (tc, y, z, s = 1, x = 0) =>
  merge([
    rbox(0.022, 0.1 * s, 0.24 * s, tc.main, { x, y: y - 0.06 * s, z: z - 0.14 * s, rx: 0.12 }, 0.006),
    rbox(0.026, 0.03 * s, 0.24 * s, tc.light, { x, y: y - 0.06 * s, z: z - 0.14 * s, rx: 0.12 }, 0.005),
    sphere(0.03 * s, C.yellow, { x, y: y + 0.01, z }, 8, 6),
  ]);

/** A barrel made of a round brick with two hoops. */
export function barrel(x, y, z, { r = 0.075, h = 0.17, color = C.black, hoop = C.darkGrey, lid = null, lying = false } = {}) {
  const geos = [cyl(r * 0.92, r * 0.92, h, 12, color, {}), cyl(r, r, h * 0.5, 12, color, {})];
  for (const k of [-0.32, 0.32]) geos.push(cyl(r * 1.04, r * 1.04, h * 0.12, 12, hoop, { y: h * k }));
  if (lid) geos.push(cyl(r * 0.72, r * 0.72, 0.012, 12, lid, { y: h / 2 + 0.004 }));
  const g = merge(geos);
  if (lying) g.rotateX(Math.PI / 2);
  return g.translate(x, y + (lying ? r : h / 2), z);
}

export function crate(x, y, z, s = 0.17, color = C.tan, trim = C.reddishBrown, ry = 0) {
  const g = merge([rbox(s, s, s, color, { y: s / 2 }, 0.01), rbox(s * 1.04, s * 0.16, s * 1.04, trim, { y: s * 0.12 }, 0.006), rbox(s * 1.04, s * 0.16, s * 1.04, trim, { y: s * 0.88 }, 0.006), stud(trim, 0, s * 0.96, 0, 8)]);
  return g.rotateY(ry).translate(x, y, z);
}

/** A sailor about a stud wide: enough to see who is on board from far above. */
export function mate(x, y, z, { shirt, hat, orc = false, s = 1 } = {}) {
  const skin = orc ? ORC_SKIN : SKIN;
  const geos = [
    cyl(0.045 * s, 0.062 * s, 0.13 * s, 10, shirt, { x, y: y + 0.065 * s, z }),
    sphere(0.05 * s, skin, { x, y: y + 0.165 * s, z }, 10, 8),
    cyl(0.03 * s, 0.056 * s, 0.04 * s, 10, hat, { x, y: y + 0.2 * s, z }),
  ];
  for (const k of [-1, 1]) {
    geos.push(sphere(0.02 * s, skin, { x: x + k * 0.068 * s, y: y + 0.075 * s, z: z + 0.02 * s }, 6, 5));
    if (orc) geos.push(cyl(0.002, 0.014 * s, 0.07 * s, 6, C.bone, { x: x + k * 0.055 * s, y: y + 0.225 * s, z, rz: -k * 0.7 }));
  }
  return merge(geos);
}

/** A round shield hung on a ship's side. */
export const sideShield = (side, x, y, z, color, boss = C.steel, r = 0.09) =>
  merge([cyl(r, r, 0.026, 14, color, { x: side * x, y, z, rz: Math.PI / 2 }), cyl(r * 0.72, r * 0.72, 0.03, 14, boss === C.steel ? C.darkGrey : boss, { x: side * x, y, z, rz: Math.PI / 2 }), sphere(r * 0.34, boss, { x: side * (x + 0.012), y, z }, 8, 6)]);

/** A curved horn or tusk from (x, y, z), bending as it goes; angles in radians about X and Z. */
export function horn(x, y, z, size, { rx = 0, rz = 0, bend = 0.35, bendX = 0, color = C.bone, thick = 0.11 } = {}) {
  const geos = [];
  const p = new THREE.Vector3(x, y, z);
  const d = new THREE.Vector3();
  const e = new THREE.Euler();
  const n = 4;
  for (let i = 0; i < n; i++) {
    const L = size / n;
    e.set(rx, 0, rz);
    d.set(0, 1, 0).applyEuler(e);
    const r0 = size * thick * (1 - i / n) + 0.003;
    const r1 = size * thick * (1 - (i + 1) / n) + 0.002;
    geos.push(cyl(r1, r0, L * 1.1, 8, color, { x: p.x + (d.x * L) / 2, y: p.y + (d.y * L) / 2, z: p.z + (d.z * L) / 2, rx, rz }));
    p.addScaledVector(d, L);
    rz += bend;
    rx += bendX;
  }
  return merge(geos);
}
