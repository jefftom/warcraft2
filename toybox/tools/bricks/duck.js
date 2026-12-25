// The rubber duck that a bewitched unit turns into: one glossy moulded piece
// for the body and one for the head, with a scarf in its owner's colour. It
// faces +Z and stands on y = 0 like everybody else, only with less dignity.

import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { teamColors } from '../../../src/three/palette.js';
import { cyl, merge, part, rbox, sphere, torus } from './kit.js';

const YELLOW = '#ffc90e';
const SHADE = '#f5b400';
const BILL = '#f4670f';

/** A ball pushed out of shape by `mould(p)`, smooth all over. */
function moulded(r, color, mould, w = 34, h = 22) {
  const g = new THREE.SphereGeometry(r, w, h);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const smooth = mergeVertices(g, 1e-4);
  const pos = smooth.attributes.position;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    mould(p.fromBufferAttribute(pos, i));
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  smooth.computeVertexNormals();
  return part(smooth, color);
}

/** A plump hull that sits flat and sweeps up to a pointed tail. */
function body(tc) {
  const hull = moulded(1, YELLOW, (p) => {
    const back = Math.max(0, -p.z);
    const front = Math.max(0, p.z);
    const tail = back ** 2.6;
    p.set(p.x * 0.33 * (1 - tail * 0.5), p.y * 0.27 * (1 - tail * 0.4) + tail * 0.2 + front * 0.03, p.z * (0.39 + tail * 0.02));
    p.y = Math.max(p.y, -0.215);
  }).translate(0, 0.24, -0.03);
  const wing = (side) =>
    moulded(1, SHADE, (p) => {
      const back = Math.max(0, -p.z);
      p.set(p.x * 0.055, p.y * 0.125 * (1 - back * 0.5) + back * back * 0.1, p.z * 0.23);
    }, 18, 12)
      .rotateY(side * 0.16)
      .rotateZ(side * 0.2)
      .translate(side * 0.31, 0.3, -0.06);
  const knot = { x: 0.13, y: 0.45, z: 0.23 };
  return merge([
    hull,
    wing(-1),
    wing(1),
    // The scarf: a fat ring with a knot and two ends, striped at the tips.
    torus(0.172, 0.058, tc.main, { y: 0.475, z: 0.1, rx: Math.PI / 2 - 0.16 }),
    torus(0.176, 0.024, tc.light, { y: 0.505, z: 0.1, rx: Math.PI / 2 - 0.16 }),
    sphere(0.058, tc.main, knot, 12, 8),
    ...[[-0.35, 0.24], [0.3, 0.19]].flatMap(([lean, len]) => {
      const down = (d) => ({ x: knot.x + 0.02 + Math.sin(lean + 0.35) * d, y: knot.y - Math.cos(lean) * d, z: knot.z + 0.055 + d * 0.12, rz: lean + 0.35, rx: -0.12, ry: 0.35 });
      return [rbox(0.085, len, 0.028, tc.main, down(len / 2), 0.012), rbox(0.087, 0.035, 0.034, tc.light, down(len - 0.035), 0.01)];
    }),
  ]);
}

/** The head, turning about the neck, with a cheerful bill and big painted eyes. */
function head() {
  const lip = (y, open, k) =>
    moulded(1, BILL, (p) => {
      const out = Math.max(0, p.z);
      p.set(p.x * (0.105 + out * 0.012) * k, p.y * 0.03 + out * out * open, p.z * 0.125 * k);
    }, 18, 10).translate(0, y, 0.23);
  return merge([
    moulded(0.225, YELLOW, (p) => p.set(p.x * 0.98, p.y * 0.97, p.z)).translate(0, 0.17, 0.03),
    // A tuft that will not lie down.
    ...[[0, 0.075, -0.5], [0.028, 0.06, -0.95], [-0.028, 0.055, -1.1]].map(([x, len, rx]) => cyl(0.004, 0.024, len * 1.5, 8, YELLOW, { x, y: 0.41 - Math.abs(x) * 0.5, z: -0.015 + rx * 0.02, rx, rz: -x * 9 })),
    lip(0.135, 0.05, 1),
    lip(0.105, -0.012, 0.82),
    ...[-1, 1].flatMap((k) => [
      sphere(0.05, '#ffffff', { x: k * 0.098, y: 0.232, z: 0.2, sz: 0.5, sy: 1.25, ry: k * 0.45, rx: -0.2 }, 14, 10),
      sphere(0.034, '#15161a', { x: k * 0.098, y: 0.234, z: 0.216, sz: 0.55, sy: 1.25, ry: k * 0.45, rx: -0.2 }, 12, 8),
      sphere(0.012, '#ffffff', { x: k * 0.098 + 0.01, y: 0.253, z: 0.233 }, 8, 6),
    ]),
  ]);
}

const bodies = new Map();
let headGeo = null;

const POP = 0.32; // seconds it takes to puff up

export class DuckFigure {
  /** `popping` when somebody has just been turned into it, before our eyes. */
  constructor(layer, u, popping = false) {
    this.key = 'duck';
    this.type = u.type;
    this.isDuck = true;
    if (!bodies.has(u.owner)) bodies.set(u.owner, body(teamColors(u.owner)));
    headGeo ??= head();
    const solid = (geo) => {
      const m = layer.solid(geo);
      m.material = layer.rubberMat;
      return m;
    };
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.head = new THREE.Group();
    this.head.position.set(0, 0.5, 0.1);
    this.head.add(solid(headGeo));
    this.body.add(solid(bodies.get(u.owner)), this.head);
    this.root.add(this.body);
    this.pop = popping ? 0 : 1;
    this.squeeze = 0;
    this.yaw = Math.atan2(u.dirX || 0, u.dirY || 1);
  }

  update(u, dt, clock) {
    this.pop = Math.min(1, this.pop + dt / POP);
    this.squeeze = u.flash > 0 ? 1 : Math.max(0, this.squeeze - dt * 5);
    const walking = u.moving;
    const ph = u.walkAnim * Math.PI * 2 * 0.95;
    const t = clock + u.id * 1.7;
    // Now and then it gives a silent quack.
    const quack = Math.max(0, Math.sin(t * 1.3) - 0.93) * 9 * Math.max(0, Math.sin(t * 22));
    // From side to side, foot by foot; standing still it only bobs.
    const roll = walking ? Math.sin(ph) * 0.24 : Math.sin(t * 1.6) * 0.03;
    this.body.rotation.set(walking ? 0.05 : 0, walking ? Math.cos(ph) * 0.16 : 0, roll);
    this.body.position.set(walking ? Math.sin(ph) * -0.03 : 0, walking ? Math.abs(Math.sin(ph)) * 0.06 : 0, 0);
    this.head.rotation.set(-quack * 0.5 + (walking ? Math.sin(ph * 2) * 0.08 : 0), walking ? 0 : Math.sin(t * 0.7) * Math.sin(t * 0.23) * 0.7, -roll * 0.7);
    // Rubber: it puffs up past its size, then settles; a blow squashes it.
    const k = this.pop;
    const puffed = k < 1 ? 0.3 + 0.7 * k + Math.sin(k * Math.PI) * 0.45 : 1;
    const flat = this.squeeze * 0.24 + Math.max(0, -Math.sin(t * 1.6)) * 0.012;
    this.body.scale.set(puffed * (1 + flat * 0.6), puffed * (1 - flat), puffed * (1 + flat * 0.6));
  }

  dispose() {
    this.root.removeFromParent();
  }
}
