// RTS camera: looks down at a ground target from a fixed pitch, pans across
// the map, zooms in and out and turns around its target. Also converts between screen pixels and the
// ground plane for picking.

import * as THREE from 'three';

const PITCH = THREE.MathUtils.degToRad(56);
// The first look of an opening shot: from farther off and lower down.
const FAR = 54;
const FAR_PITCH = THREE.MathUtils.degToRad(27);
const QUARTER = Math.PI / 2;
const CATCH = 0.09; // this close to north, east, south or west, a turn stops there

export class CameraRig {
  constructor(mapW, mapH) {
    this.mapW = mapW;
    this.mapH = mapH;
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.5, 400);
    this.target = new THREE.Vector3(mapW / 2, 0, mapH / 2);
    this.distance = 25;
    this.goalDistance = 25;
    this.minDistance = 11;
    this.maxDistance = 44;
    // 0 looks north, up the map; a turn to the left is positive. `wish` is where the hand is.
    this.yaw = 0;
    this.wish = 0;
    this.margin = 2; // tiles the view may go past the edge of the map
    this.width = 1;
    this.height = 1;
    this.raycaster = new THREE.Raycaster();
    // 1 at the start of an opening shot, 0 in the usual place.
    this.away = 0;
    this.arrival = null;
    this.focus = new THREE.Vector3(); // what the camera looks at, and from how far
    this.reach = 25;
    this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._v = new THREE.Vector3();
    this._ndc = new THREE.Vector2();
    this.apply();
  }

  setSize(w, h) {
    this.width = Math.max(1, w);
    this.height = Math.max(1, h);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.apply();
  }

  /** Eases zoom toward its goal; call every frame. */
  update(dt) {
    const k = Math.min(1, dt * 10);
    this.distance += (this.goalDistance - this.distance) * k;
    const turn = this.goalYaw - this.yaw;
    this.yaw = Math.abs(turn) < 0.0005 ? this.goalYaw : this.yaw + turn * k;
    if (this.arrival) {
      const a = this.arrival;
      a.time += dt;
      this.away = 1 - THREE.MathUtils.smootherstep(a.time, 0, a.seconds);
      if (a.time >= a.seconds) this.arrival = null;
    } else if (this.away) this.away = this.away < 0.002 ? 0 : this.away * (1 - k);
    this.clamp();
    this.apply();
  }

  get goalYaw() {
    const main = Math.round(this.wish / QUARTER) * QUARTER;
    return Math.abs(this.wish - main) < CATCH ? main : this.wish;
  }

  /** How far the view is turned and zoomed, or soon will be. Setting it takes effect at once. */
  get pose() {
    return { yaw: this.goalYaw, distance: this.goalDistance };
  }

  set pose({ yaw, distance }) {
    this.yaw = this.wish = yaw;
    this.distance = this.goalDistance = THREE.MathUtils.clamp(distance, this.minDistance, this.maxDistance);
    this.clamp();
    this.apply();
  }

  /** Turns the view around the middle: to the left if `angle` is positive. */
  turnBy(angle) {
    this.arrival = null;
    this.wish += angle;
  }

  /** To the next eighth on the left (1) or on the right (-1), or back to where north is up (0). */
  turnStep(way) {
    this.arrival = null;
    const eighth = QUARTER / 2;
    if (way) this.wish = (Math.round(this.goalYaw / eighth) + way) * eighth;
    else {
      // The short way around.
      this.yaw -= Math.round(this.yaw / (4 * QUARTER)) * 4 * QUARTER;
      this.wish = 0;
    }
  }

  apply() {
    let d = this.distance;
    let pitch = PITCH;
    this.focus.copy(this.target);
    if (this.away) {
      const k = this.away;
      this.focus.x += (this.mapW / 2 - this.focus.x) * 0.3 * k;
      this.focus.z *= 1 - 0.45 * k;
      d += (FAR - d) * k;
      pitch += (FAR_PITCH - PITCH) * k;
    }
    this.reach = d;
    const t = this.focus;
    const back = Math.cos(pitch) * d;
    this.camera.position.set(t.x + Math.sin(this.yaw) * back, t.y + Math.sin(pitch) * d, t.z + Math.cos(this.yaw) * back);
    this.camera.lookAt(t);
    this.camera.updateMatrixWorld();
  }

  /** Starts far away, looking across the map, and glides to where the view belongs. */
  arrive(seconds) {
    this.arrival = { time: 0, seconds };
    this.away = 1;
    this.apply();
  }

  // Keep the view over the map, allowing a small margin past each edge.
  clamp() {
    const side = this.visibleHalfWidth() * 0.85;
    // How far the top and bottom screen edges reach past the target on the ground.
    const half = THREE.MathUtils.degToRad(this.camera.fov) / 2;
    const camH = Math.sin(PITCH) * this.distance;
    const back = Math.cos(PITCH) * this.distance;
    const far = camH / Math.tan(PITCH - half) - back;
    const near = back - camH / Math.tan(PITCH + half);
    // How much of that lies along each edge of the map. Seen from a corner it is less,
    // or that corner could never be brought into view.
    const s = Math.sin(this.yaw);
    const c = Math.cos(this.yaw);
    const k = 1 - 1.8 * s * s * c * c;
    const reach = (ahead, along) => ((ahead > 0 ? far : near) * ahead * ahead + side * along * along) * k;
    const keep = (at, size, before, after) =>
      THREE.MathUtils.clamp(at, Math.min(before - this.margin, size / 2), Math.max(size - after + this.margin, size / 2));
    this.target.x = keep(this.target.x, this.mapW, reach(s, c), reach(-s, c));
    this.target.z = keep(this.target.z, this.mapH, reach(c, s), reach(-c, s));
  }

  visibleHalfWidth() {
    const vfov = THREE.MathUtils.degToRad(this.camera.fov);
    return Math.tan(vfov / 2) * this.distance * this.camera.aspect;
  }

  /** World units per screen pixel around the view centre. */
  unitsPerPixel() {
    const vfov = THREE.MathUtils.degToRad(this.camera.fov);
    return (2 * Math.tan(vfov / 2) * this.distance) / this.height;
  }

  centerOn(x, z) {
    this.arrival = null;
    this.target.x = x;
    this.target.z = z;
    this.clamp();
    this.apply();
  }

  panBy(dxPx, dyPx) {
    this.arrival = null;
    const k = this.unitsPerPixel();
    const right = dxPx * k;
    const back = (dyPx * k) / Math.sin(PITCH);
    const s = Math.sin(this.yaw);
    const c = Math.cos(this.yaw);
    this.target.x += right * c + back * s;
    this.target.z += back * c - right * s;
    this.clamp();
    this.apply();
  }

  zoomBy(delta) {
    this.arrival = null;
    this.goalDistance = THREE.MathUtils.clamp(this.goalDistance * Math.exp(delta * 0.0012), this.minDistance, this.maxDistance);
  }

  /** Screen pixel -> point on the ground plane (y = 0), or null. */
  screenToGround(sx, sy, out = new THREE.Vector3()) {
    this._ndc.set((sx / this.width) * 2 - 1, -(sy / this.height) * 2 + 1);
    this.raycaster.setFromCamera(this._ndc, this.camera);
    return this.raycaster.ray.intersectPlane(this.plane, out);
  }

  /** World point -> screen pixel. `z` of the result is NDC depth (< 1 is in front). */
  project(x, y, z, out = { x: 0, y: 0, z: 0 }) {
    this._v.set(x, y, z).project(this.camera);
    out.x = (this._v.x * 0.5 + 0.5) * this.width;
    out.y = (-this._v.y * 0.5 + 0.5) * this.height;
    out.z = this._v.z;
    return out;
  }

  /** Approximate on-screen size in pixels of `size` world units at a point. */
  pixelsAt(x, y, z, size) {
    const d = this.camera.position.distanceTo(this._v.set(x, y, z));
    const vfov = THREE.MathUtils.degToRad(this.camera.fov);
    return (size / (2 * Math.tan(vfov / 2) * d)) * this.height;
  }
}
