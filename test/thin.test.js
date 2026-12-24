import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { thin } from '../src/three/brick/thin.js';
import { skin } from '../src/three/brick/rigged.js';

const triangles = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const painted = (geo, r, g, b) => {
  const n = geo.attributes.position.count;
  geo.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => [r, g, b][i % 3]), 3));
  return geo;
};

test('a thin figure has fewer triangles, the same size, and keeps its bones and colors apart', () => {
  const head = painted(new THREE.SphereGeometry(0.2, 40, 30), 1, 0, 0);
  const body = painted(new THREE.SphereGeometry(0.3, 40, 30), 0, 0, 1);
  const { geometry } = skin([[head, 0, 0.6, 0], [body, 0, 0.3, 0]]);
  const slim = thin(geometry);
  assert.ok(triangles(slim) < triangles(geometry) / 2, `${triangles(slim)} of ${triangles(geometry)}`);
  geometry.computeBoundingBox();
  slim.computeBoundingBox();
  for (const side of ['min', 'max']) assert.ok(geometry.boundingBox[side].distanceTo(slim.boundingBox[side]) < 0.06);
  const { color, skinIndex, skinWeight } = slim.attributes;
  for (let i = 0; i < color.count; i++) {
    assert.equal(color.getX(i), skinIndex.getX(i) === 0 ? 1 : 0, 'red is the head, the first bone');
    assert.equal(skinWeight.getX(i), 1);
  }
  assert.equal(thin(geometry), slim, 'made once');
});

test('simple things and those that need more than a color stay as they are', () => {
  const box = painted(new THREE.BoxGeometry(1, 1, 1), 1, 1, 1);
  assert.equal(thin(box), box);
  const odd = painted(new THREE.SphereGeometry(0.2, 60, 40), 1, 1, 1);
  odd.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(odd.attributes.position.count), 1));
  assert.equal(thin(odd), odd);
});
