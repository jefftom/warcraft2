// The camera of the 3D views: turning, scrolling along with it, and the edges of the map.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CameraRig } from '../src/three/rig.js';

const QUARTER = Math.PI / 2;
const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);

function setup(yaw = 0) {
  const rig = new CameraRig(64, 64);
  rig.setSize(1000, 700);
  rig.centerOn(32, 32);
  rig.wish = rig.yaw = yaw;
  rig.apply();
  return rig;
}
const settle = (rig) => {
  for (let i = 0; i < 200; i++) rig.update(1 / 60);
};

test('keys turn by an eighth, and home is north by the short way', () => {
  const rig = setup();
  rig.turnStep(1);
  rig.turnStep(1);
  settle(rig);
  near(rig.yaw, QUARTER);
  // Now the camera stands in the east and looks west.
  assert.ok(rig.camera.position.x > rig.target.x + 5);
  near(rig.camera.position.z, rig.target.z);
  for (let i = 0; i < 5; i++) rig.turnStep(1);
  settle(rig);
  rig.turnStep(0);
  assert.ok(Math.abs(rig.yaw) <= 2 * QUARTER + 1e-9);
  settle(rig);
  near(rig.yaw, 0);
});

test('a turn by hand stops at north, east, south and west', () => {
  const rig = setup();
  rig.turnBy(QUARTER - 0.05);
  settle(rig);
  near(rig.yaw, QUARTER);
  // The hand has not lost its place: a little more, and it goes on.
  rig.turnBy(0.2);
  settle(rig);
  near(rig.yaw, QUARTER + 0.15);
});

test('whichever way one looks, the map follows the hand', () => {
  for (const yaw of [0, 0.4, QUARTER, 2.5, Math.PI, -2]) {
    const rig = setup(yaw);
    // What was 100 pixels to the right and 60 above the middle...
    const g = rig.screenToGround(600, 290);
    const before = rig.project(g.x, 0, g.z);
    near(before.x, 600, 1e-3);
    near(before.y, 290, 1e-3);
    // ...comes to the left and down when the view moves right and up.
    const middle = rig.screenToGround(500, 350);
    rig.panBy(100, -60);
    const after = rig.project(middle.x, 0, middle.z);
    near(after.x, 400, 8);
    near(after.y, 410, 8);
  }
});

test('every corner of the map can be brought into view from every side', () => {
  for (const distance of [11, 25, 44]) {
    for (let eighth = 0; eighth < 8; eighth++) {
      for (const [x, z] of [[0, 0], [64, 0], [0, 64], [64, 64], [32, 0], [0, 32]]) {
        const rig = setup((eighth * QUARTER) / 2);
        rig.distance = rig.goalDistance = distance;
        rig.margin = 2;
        rig.centerOn(x, z);
        const p = rig.project(x, 0, z);
        assert.ok(p.x > -1 && p.x < 1001 && p.y > -1 && p.y < 701, `corner ${x},${z} from ${eighth} eighths at ${distance}: ${p.x | 0},${p.y | 0}`);
      }
    }
  }
});

test('a new view takes over the camera as it was held, without swinging round', () => {
  const old = setup();
  old.turnStep(1);
  old.turnStep(1);
  old.zoomBy(-300);
  settle(old);
  old.centerOn(20, 40);
  const rig = new CameraRig(64, 64);
  rig.setSize(1000, 700);
  rig.pose = old.pose;
  rig.centerOn(old.target.x, old.target.z);
  near(rig.yaw, QUARTER);
  near(rig.distance, old.distance, 0.01);
  const { x, z } = rig.camera.position;
  settle(rig);
  near(rig.camera.position.x, x);
  near(rig.camera.position.z, z);
  rig.pose = { yaw: 0, distance: 1e6 };
  assert.equal(rig.distance, rig.maxDistance);
});
